# Como instalar o Simulador de circuitos

Este guia é para quem vai usar o programa no próprio computador. Não precisa saber programar.

## Do que você precisa

- Um computador com **Windows 10 ou 11, de 64 bits**.
- Cerca de **400 MB** livres no disco.
- O arquivo do instalador: `simulador-de-circuitos-0.1.0-instalador.exe` (cerca de 115 MB). Ele fica na página de versões do projeto (passo 1); também pode ser entregue por um pen drive. O número no nome (0.1.0) muda a cada versão.

Não é preciso ser administrador do computador, a menos que você escolha instalar para todos os usuários (passo 4).

## Passo a passo

### 1. Baixe o instalador

Abra a página da versão mais recente:

**https://github.com/rolfpeterdalka/simulador-fluidos/releases/latest**

Em **Assets**, clique em `simulador-de-circuitos-…-instalador.exe`. Os outros itens da lista (o código-fonte) não são necessários.

Se o navegador avisar que o arquivo "não é baixado com frequência" ou que "pode ser perigoso", abra o menu do aviso (os três pontinhos ao lado do arquivo) e escolha **Manter**. Pode aparecer ainda **Mostrar mais** e, em seguida, **Manter assim mesmo**.

O aviso aparece porque o instalador não tem assinatura digital. Esse certificado é pago, e o programa é distribuído de graça. O arquivo é o mesmo; só falta o "selo".

### 2. Abra o instalador

Dê dois cliques no arquivo baixado. Ele costuma ficar na pasta **Downloads**.

### 3. Passe pelo aviso do Windows

Na primeira vez, o Windows pode mostrar uma tela azul com o título **"O Windows protegeu o computador"**.

1. Clique em **Mais informações**.
2. Clique em **Executar assim mesmo**.

Se o seu antivírus também perguntar, permita a execução do arquivo.

### 4. Siga o assistente

O assistente aparece no idioma do Windows.

1. **Para quem instalar:**
   - **Somente para mim** é o recomendado e não pede senha de administrador.
   - **Para todos os usuários** serve para computadores de laboratório e pede a senha de administrador.
2. **Pasta de destino:** deixe a pasta proposta ou escolha outra.
3. Clique em **Instalar** e espere a barra terminar.
4. Deixe marcada a opção de executar o programa e clique em **Concluir**.

O instalador cria um atalho **Simulador de circuitos** na Área de Trabalho e no menu Iniciar.

### 5. Primeira abertura

O programa pergunta quais tecnologias você vai usar: pneumática, hidráulica, elétrica e eletrônica. Marque as que quiser e clique em **OK**. Se não quiser que ele pergunte de novo, desmarque **Perguntar ao iniciar**.

Os arquivos do programa passam a abrir com dois cliques:

| Extensão | O que é |
|---|---|
| `.sfdc` | Página de circuito |
| `.sfdp` | Projeto |
| `.sfdt` | Modelo de projeto |
| `.sfdl` | Biblioteca de símbolos |

## Atualizar para uma versão nova

Baixe o instalador novo e faça os mesmos passos. Ele substitui a versão anterior. Seus arquivos, suas opções e suas bibliotecas continuam como estavam.

## Desinstalar

Abra **Configurações › Aplicativos**, procure **Simulador de circuitos** e escolha **Desinstalar**.

Os circuitos que você salvou não são apagados. As suas opções ficam guardadas na pasta `%APPDATA%\Simulador de circuitos`. Para apagá-las também, cole esse endereço na barra do Explorador de Arquivos e exclua a pasta.

## Problemas comuns

| O que acontece | O que fazer |
|---|---|
| Não aparece **Executar assim mesmo** | Clique antes em **Mais informações**. Em computadores de escola ou de empresa, a rede pode bloquear programas sem assinatura. Peça ao responsável pela informática para liberar o arquivo. |
| O antivírus apagou o arquivo | Restaure o arquivo pela quarentena do antivírus, ou baixe de novo e permita a execução. |
| Pede senha de administrador | Você escolheu **Para todos os usuários**. Volte e escolha **Somente para mim**. |
| O programa abre com o tema escuro (ou claro) | Troque em **Opções › Aparência › Tema**. |

## E no navegador?

O mesmo programa também funciona dentro do navegador, sem instalar nada:

**https://rolfpeterdalka.github.io/simulador-fluidos/**

A página baixa o programa ao abrir (poucos megabytes) e depois roda no próprio computador: enquanto ela estiver aberta, a simulação não depende da internet.

No navegador, algumas coisas funcionam diferente:

| Recurso | No navegador | No programa instalado |
|---|---|---|
| Desenhar e simular | Sim | Sim |
| Abrir e salvar arquivos | Pelos diálogos do navegador. Nos navegadores que não oferecem acesso direto a arquivos, salvar vira baixar o arquivo. | Direto nas pastas do computador |
| Cópia de segurança (`.bak`) e pasta própria para cada projeto | Não | Sim |
| Servidor e cliente OPC UA | Não | Sim |
| Módulo de entradas e saídas pela porta serial | Só nos navegadores baseados no Chromium, depois de liberar a porta | Sim |
| Onde ficam as opções | No navegador. Limpar os dados do site apaga as opções. | Na pasta do usuário |

Para usar em aula sem rede, ou para os recursos de automação, prefira o programa instalado.

---

*Para quem desenvolve:* o instalador é gerado com `npm run dist:desktop` (veja o README).
