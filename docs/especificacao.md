# RPG Quest — Especificação do módulo

## Decisões da reescrita 0.2 (22/12/2026)

A versão 0.2 refez código, interface e navegação, mantendo as artes aprovadas. O Pedro deixou estas decisões a cargo do Claude. Onde divergirem do texto original abaixo, valem estas:

- **Acesso:** rastreador flutuante sempre na tela, Shift+Q, ferramentas nas camadas de Tokens e Notas e botão na aba de Diários.
- **Leitura separada da edição:** o documento só mostra a quest; montar é no Editor, que grava sozinho. No documento, o mestre tem marcas discretas (olhos, caixas, relógio) e a visão do grupo.
- **Diagramação automática:** o texto se distribui pelas páginas da arte. Não há barra de rolagem nem texto fora do papel.
- **Pins:** colocados com prévia no cursor. Jogadores veem os pins da etapa atual; os de outras etapas aparecem apagados só para o mestre. Selos no pin: quem vê (só mestre), relógio e contador.
- **Conclusão:** a última etapa pergunta antes de concluir. Status, etapas e exclusões têm Desfazer.
- **Anotações:** guardadas no usuário que escreveu, funcionam sem o mestre conectado.
- **Avisos:** o jogador é avisado quando o mestre revela algo novo; os demais, quando alguém anota.
- **Animação da etapa:** a folha vira e a nova página traz o nome da etapa seguinte. O fogo segue uma borda irregular de papel queimando.
- **Conjunto genérico provisório:** retirado; os quatro visuais ilustrados servem a qualquer sistema.

---

# Especificação original (10/12/2026)

Módulo para Foundry VTT que marca no mapa da campanha onde estão as missões, o que os jogadores sabem sobre elas e como elas avançam.

**Sistemas:** Daggerheart, City of Mist, Legend in the Mist, Land of Eem. O núcleo funciona em qualquer sistema e cada um desses ganha um tema próprio.

> **Temas são independentes do sistema de jogo.** Os menus agrupam temas, suportes e pins por sistema (Sistema > Tema) só para organizar; o mestre pode usar, por exemplo, os pins de Land of Eem numa campanha de Daggerheart.

---

## 1. Pins no mapa

- Cada quest (ou cada etapa ou área de uma quest) vira um **pin** posicionado na cena.
- **Passar o mouse:** abre um resumo com título, status, progresso e a última anotação visível.
- **Clicar:** abre o livro da quest (seção 6).
- **Emblema da quest:** é a forma principal de identificar a quest. Cada quest recebe um símbolo com silhueta bem distinta (espada, chave, lua, coroa, olho…). O emblema aparece no canto do pin, no painel lateral e na capa do livro. Não depende de cor, o que é importante para jogadores daltônicos.
- **Destaque ao passar o mouse:** os outros pins da mesma quest acendem e uma linha suave os liga por um instante; os pins das demais quests ficam apagados.
- **Indicador de revelação (só o mestre vê):** mostra se o pin está oculto, revelado para alguns ou revelado para todos.

## 2. Status e ícones


- Quatro status: **Disponível**, **Em andamento**, **Concluída**, **Falhou**.
- **Só o mestre muda o status.** Quando o status muda, o ícone troca na hora para todos.
- Os status se distinguem pela **forma** do ícone, não só pela cor (exclamação, check, X quebrado).
- Os ícones de cada status podem ser substituídos por imagens enviadas pelo mestre.
- **Temas de ícones prontos:** genérico (exclamação dourada), Daggerheart, City of Mist, Legend in the Mist e Land of Eem.
- **Cada sistema tem mais de um conjunto de ícones** (ex.: 2 a 3 variações por sistema). O mestre escolhe o conjunto padrão do mundo e pode trocar em cada quest.
  - ✅ **Daggerheart aprovado (10/12/2026):** Brasão heroico, Selo de pergaminho, Lanterna de viagem e Moeda gravada, pintados à mão. A bolinha do emblema fica escura em disponível/andamento, **verde na conclusão e vermelha na falha**.
  - ✅ **City of Mist aprovado (10/12/2026):** Alfinete de quadro, Placa de rua neon, Distintivo de detetive e Pin de celular, mood pulp de banca.
  - ✅ **Legend in the Mist aprovado (10/12/2026):** Pedra rúnica, Lanterna de névoa, Placa de madeira e Amuleto de folclore, mood conto de folclore.
  - ✅ **Land of Eem aprovado (10/12/2026):** Bolota de carvalho, Cogumelo de casinha, Folha de mapa e Pena de passarinho, mood fábula de animais. Cada conjunto será proposto depois, e o mestre aprova um por um.

## 3. Formato da quest (reconhecido automaticamente)

O mestre **não escolhe o formato**. Ele cria a quest e vai montando a estrutura, e o módulo reconhece o formato sozinho:

- A quest é uma **sequência de etapas**. Cada etapa tem um ou mais **objetivos**, e cada objetivo tem seu pin no mapa.
- **Uma etapa com um objetivo** → quest **simples** (sucesso ou falha).
- **Botão "+ Etapa"** → a quest vira **em etapas**. Só a etapa atual fica ativa; a próxima é revelada quando a anterior é concluída, e o pin se desloca, com animação, até o ponto dela.
- **Botão "+ Objetivo" dentro de uma etapa** → a etapa ganha um **contador** (ex.: proteger 5 áreas = 5 objetivos). Cada objetivo tem um pin próprio, e todos ficam visíveis ao mesmo tempo; o contador (ex.: 2/5) aparece nos pins e no livro.
- Os dois se combinam: por exemplo, a etapa 1 é proteger 5 áreas e a etapa 2 é enfrentar o líder.

## 4. Relógio de tempo

- Opcional em qualquer quest. O mestre define o número de segmentos.
- **Só o mestre avança** o relógio, que aparece no pin e no livro.
- Quando o relógio enche, **abre uma janela só para o mestre** perguntando se a quest falhou. Opções: **Confirmar falha** (troca o ícone e roda a animação de falha), **Manter a quest** (o relógio fica cheio e a quest continua) ou **Adicionar tempo** (aumenta os segmentos do relógio).
- Não tem ligação com o Medo do Daggerheart: é um relógio próprio do módulo.

## 5. Revelação e privacidade

- **O mestre controla tudo** com o "olho" de revelação, que pode ser aplicado a:
  - a quest inteira;
  - cada NPC dentro da quest;
  - a descrição;
  - cada dica ou informação que o mestre escrever;
  - cada página do livro;
  - cada objetivo de uma etapa (ex.: revelar só 3 das 5 áreas no começo).
- O olho abre um menu com **uma caixinha por jogador** e um botão **"Revelar para todos"**.
- Por isso, na mesma quest, cada jogador pode ver uma versão diferente, conforme o que o personagem dele sabe.
- Uma quest pode **nascer oculta**: o mestre prepara o pin e revela quando quiser.

## 6. NPCs-chave

- O mestre arrasta para dentro da quest qualquer ator do Foundry: NPC, personagem ou adversário.
- O NPC aparece com **foto, nome e etiqueta de função** na missão (contratante, informante, aliado, suspeito, alvo ou um texto livre).
- Clicar no NPC abre a ficha ou só a imagem, conforme a permissão do ator.
- Cada NPC tem seu próprio olho de revelação, por jogador ou para todos. Um vilão pode ficar oculto numa quest já revelada.

## 7. Anotações dos jogadores

- Os jogadores escrevem dicas, informações recebidas e o progresso da quest.
- Cada anotação registra o autor e a data.
- **Cadeado:** fechado, a anotação é particular e só o autor e o mestre veem; aberto, todos os jogadores veem. Não existe escolha jogador por jogador nas anotações.

## 8. Layout: o livro da quest

- A quest não abre numa janela comum. Ela abre como um **objeto do mundo do jogo**, com moldura, textura de página, tipografia e ornamentos do tema.
- Referência: Heavy Lore (visual de página, folhear como livro, layout montado pelo mestre).
- **Pelo menos três suportes por tema.** O mestre escolhe o padrão do mundo e pode mudar em cada quest:
  - **Daggerheart:** livro de duas páginas, pergaminho enrolado, cartaz de quadro de missões, carta;
  - **City of Mist:** pasta de arquivo policial (página única), caderno de detetive, quadro de pistas, celular, computador;
  - **Legend in the Mist:** caderno de couro, pergaminho de folclore, tábua entalhada, carta;
  - **Land of Eem:** livro ilustrado, diário de explorador, carta dobrada.
- Cada suporte define se usa duas páginas lado a lado ou uma página só.
- ✅ **Arte aprovada — Daggerheart (10/12/2026):** livro aberto, pergaminho enrolado, cartaz de missões e carta, pintados à mão, mood estrada gasta. 
- ✅ **Arte aprovada — City of Mist (10/12/2026):** caderno de detetive, pasta de arquivo, quadro de pistas, celular e computador (texto claro na tela), mood pulp de banca; capas fechadas de caderno e pasta. Telas bloqueadas feitas em código (brilho, cadeado, título, emblema e "toque para desbloquear") sobre as telas vazias. 
- ✅ **Arte aprovada — Legend in the Mist (10/12/2026):** caderno de couro, pergaminho de folclore, tábua entalhada e carta, mood conto de folclore; capas fechadas de caderno, pergaminho e carta. 
- ✅ **Arte aprovada — Land of Eem (10/12/2026):** livro ilustrado, diário de explorador e carta de folha, mood fábula de animais; capas fechadas dos três. Todos os suportes dos quatro sistemas têm arte; só o "Livro simples" genérico segue provisório.
- **Páginas com animação de folhear.** Estrutura padrão: Capa (título, emblema, status, descrição, relógio/contador) → NPCs-chave → Dicas do mestre → Anotações dos jogadores.
- O mestre pode **reordenar e criar páginas**, escolher o que entra em cada uma e colocar imagens.
- O mestre também pode trocar a textura e a moldura.
- **Dois modos**, alternados por um botão discreto no canto:
  - **Edição:** mostra os controles (olhos, cadeados, acessos, adicionar e reordenar).
  - **Visualização:** sem controles, só a página, para imersão.
- **Jogadores também têm o modo de edição, com controles limitados:** escrevem e editam as próprias anotações, usam o cadeado e reorganizam as páginas de anotação. Não veem os olhos de revelação, não sabem o que está oculto e não editam o conteúdo do mestre nem os NPCs.
- ⚠️ **Ícones do topo das janelas** (fechar, menu, configurações etc.): em módulos anteriores apareceram como quadradinhos vazios. Neste módulo, **todas as janelas usam ícones próprios em SVG, embutidos no módulo e no estilo do tema**, sem depender da fonte de ícones do Foundry. Isso deve ser conferido ao vivo no Foundry v14 antes de cada entrega.
- ⚠️ Na hora de criar o layout, usar a **Taste Skill** (instalada pelo Claude Code; deve aparecer numa conversa nova, ou o zip pode ser enviado).

### Fontes, anotações e capa fechada
- **Fontes por quest, 3 escolhas:** título, texto do mestre e anotações. Opções embutidas (licença OFL): Caveat, Kalam, Homemade Apple (manuscritas); IM Fell English, Cinzel (livro antigo); MedievalSharp, Uncial Antiqua (medieval); Special Elite, Courier Prime (máquina de escrever). Cada tema tem um padrão.
- **Anotações escritas no papel:** sem caixa; tinta manuscrita, assinatura no fim ("— Nome, data") e um traço de tinta entre anotações.
- **Capa fechada:** livro, pergaminho e carta (envelope lacrado) aparecem fechados só com título e emblema; ao clicar, abrem com animação. O antigo conteúdo da capa vira a página "Resumo". ✅ Arte aprovada (Daggerheart).
- **Sem moldura de janela:** o documento flutua sobre a cena, sem fundo nem barra. Controles em bolinhas flutuantes (arrastar, editar, configurar, fechar); páginas viram clicando nas bordas do documento ou nas setas flutuantes das laterais.

## 9. Animações de sucesso, falha e etapa

- Aparecem na tela de **todos os jogadores**, com som e com uma **frase escolhida pelo mestre**.
- Ao criar a quest, o mestre **escolhe a animação** de cada evento:
  - **Falha:** o fogo consome o livro da quest e as cinzas sobem; ou um **punhal crava na quest**, prendendo-a; ou o suporte (carta, pergaminho ou livro) **vai se rasgando** em pedaços que caem.
- As animações se adaptam a cada suporte (ex.: no celular, a tela racha e apaga na falha).
  - **Sucesso:** selo de cera dourado com o emblema, página iluminada com faíscas de luz, ou estandarte com o emblema.
  - **Etapa:** uma página vira sozinha e o pin voa até o próximo ponto.
- **A frase do mestre nunca é escrita sobre o material.** Ela aparece num **overlay por cima de toda a tela**, legível e separado do conteúdo da quest, para não se confundir com o texto do suporte.
- Cada tema pode ter variações. No City of Mist, por exemplo, a falha é a pasta queimando e o sucesso é o carimbo de "caso encerrado".
- Cada quest guarda a animação, a frase e o som escolhidos.
- **Botão "Pré-visualizar"** (só o mestre vê): roda a animação localmente para testar.

### Animações aprovadas (10/12/2026)
Falha: fogo (tosta das bordas, brasas, fumaça), punhal (crava, tela treme, documento fica torto), rasgo (duas metades caem). Sucesso: selo de cera (carimba, anel de brilho), página iluminada (brilho pulsante, vagalumes), estandarte (desce e balança). Etapa: página virando + pin voando com rastro dourado. Variações: celular/computador — falha racha e apaga, sucesso vira notificação "caso encerrado"; pasta/caderno/quadro do City of Mist — selo vira carimbo vermelho. As animações usam a arte do suporte da quest. Artes de efeito aprovadas (`assets/fx/`): punhal (fantasia), faca de mola (City of Mist), selo de cera dourado, estandarte vermelho e celular quebrado.

### Sons (gerados pelo Pedro no Flora)
`assets/sounds/`: falha-fogo, falha-punhal, falha-rasgo, falha-tela, sucesso-selo, sucesso-carimbo, sucesso-iluminada, sucesso-estandarte, sucesso-notificacao, etapa-pagina (.ogg). O mestre pode trocar o som de cada quest.

## 10. Painel lateral

- Lista as quests com emblema, status e progresso.
- Filtra por status.
- Clicar numa quest leva a câmera até o pin no mapa.
- Os jogadores só veem o que foi revelado para eles.

---

## Pendências para decidir depois

- Aprovar os conjuntos de ícones de cada tema.
- Escolher as opções extras de animação de falha e os sons.
- Definir a versão do sistema de cada tema.

## Plataforma

- **Foundry VTT v14** (versão usada pelo mestre). Interfaces em ApplicationV2.
