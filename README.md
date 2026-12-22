# RPG Quest

Quests no mapa da campanha, para Foundry VTT 13 e 14. Funciona em qualquer sistema e traz visuais para Daggerheart, City of Mist, Legend in the Mist e Land of Eem, que podem ser misturados à vontade.

## Instalar ou atualizar

No Foundry, em *Add-on Modules > Install Module*, cole este endereço em *Manifest URL*:

```
https://raw.githubusercontent.com/pedronaraujo/rpg-quest/v0.1-base/module.json
```

Quem já tem o módulo só precisa clicar em *Check for Updates*. Quests da versão 0.1 são convertidas sozinhas na primeira vez que o mestre entra no mundo.

## Onde fica

- Botão **Quests**, sempre visível na tela (dá para arrastar).
- **Shift+Q** no teclado.
- Barra de ferramentas da cena, nas camadas de Tokens e de Notas.
- Aba de Diários, na barra lateral.

## Para o mestre

1. **Nova quest** abre o editor. Tudo grava sozinho.
2. Em **Etapas e pins**, use **Pôr no mapa**: o pin acompanha o cursor até você clicar. Também dá para arrastar o botão direto para o mapa.
3. Toda quest nasce oculta. O **olho** decide quem vê a quest e cada parte dela: jogador por jogador ou todos.
4. Na mesa, use o documento: marque objetivos, clique nas fatias do relógio, toque no olho de uma dica para revelá-la. Avanços e exclusões têm **Desfazer**.
5. A máscara no topo do documento mostra a quest como o grupo a vê.

Terminar todos os objetivos de uma etapa passa para a próxima. Na última, o módulo pergunta se a quest foi concluída.

## Para os jogadores

- Passe o mouse no pin para ver o resumo e clique para abrir o documento.
- Vire a página pelas bordas, pelas bolinhas laterais, pelas setas do teclado ou deslizando o dedo.
- Escreva em **Anotações**. O cadeado define se todos leem ou só o autor e o mestre. Funciona mesmo sem o mestre conectado.

## Limite conhecido

O Foundry envia os dados do mundo a todos os navegadores. O que está oculto não aparece na interface do jogador, mas alguém com conhecimento técnico pode encontrá-lo pelo console, como em qualquer diário do Foundry.

## Créditos

Pedro Tostes. Fontes sob licença SIL OFL ou Apache (arquivos em `assets/fonts`). Os sons foram sintetizados para o módulo; `docs/sons.md` traz a lista para quem quiser trocá-los.
