# OPC UA

O programa tem servidor e cliente OPC UA (13.1, 13.2, D162). Os dois funcionam só no aplicativo de desktop: rodam no processo principal com a biblioteca node-opcua (licença MIT), e a interface conversa com eles por mensagens. Na versão do navegador, as opções e as ligações podem ser editadas e ficam no documento, mas a simulação avisa que elas não funcionam ali.

## Servidor (13.1)

- Liga em Simulação > OPC UA > Servidor OPC UA ou em Opções > OPC UA. A opção fica gravada e o servidor volta a ligar na partida do aplicativo.
- Endereço `opc.tcp://<computador>:4840`. A porta muda nas opções. Se a porta estiver ocupada, a barra de estado mostra o erro.
- Segurança: None, Sign e SignAndEncrypt, com as políticas None e Basic256Sha256. Acesso anônimo permitido.
- As variáveis existem enquanto a simulação roda. Ao parar, a pasta do projeto some do servidor.

### Variáveis

Entram os componentes com identificação dada pelo usuário. As automáticas, que começam com "?", ficam de fora. De cada componente entram:

- os parâmetros de simulação, que são de leitura e escrita quando ajustáveis na simulação (controle deslizante ou entrada externa) e só de leitura nos demais;
- as grandezas calculadas da classe, sempre só de leitura (8.8).

A escrita numa variável só de leitura devolve `BadNotWritable`.

Hierarquia: Objects > pasta do projeto (descrição do projeto, ou "Projeto") > pasta do componente (identificação) > variáveis. Se a mesma identificação aparece em duas páginas, a segunda pasta recebe "(página n)".

Tipos e unidades:

| Variável do simulador | Tipo OPC UA |
|---|---|
| Real | Double |
| Inteiro e enumeração | Int32 |
| Booleano | Boolean |

Os valores estão nas unidades do modelo, isto é, SI com pressões absolutas em Pa. A unidade fica nos atributos e, quando há faixa, a variável é um AnalogItem com EURange e EngineeringUnits.

### Identificadores dos nós

As variáveis ficam num espaço de nomes próprio, `urn:simulador-de-circuitos:variaveis`. O índice vem no NamespaceArray do servidor, normalmente 2.

| Opção | Variável | Pasta do componente |
|---|---|---|
| Textual (padrão) | `ns=2;s=U1.v` | `ns=2;s=U1` |
| Textual detalhado | `ns=2;s=Bancada.U1.v`, com a descrição do projeto no começo | `ns=2;s=Bancada.U1` |
| Numérico | `ns=2;i=1000`, `i=1001`, … na ordem da lista | a partir de `i=1000000` |

Pontos, ponto e vírgula e espaços nos nomes viram "_" no identificador textual.

### Lista de nós

Com a opção "Gravar a lista de nós a cada simulação", o programa grava `opcua/lista-de-nos.csv` na pasta de dados do aplicativo. O arquivo é UTF-8 com BOM e separado por ponto e vírgula, com as colunas: NodeId completo, componente, variável, tipo, unidade, mínimo, máximo, acesso e descrição.

## Cliente (13.2)

As ligações são feitas em Simulação > OPC UA > Variáveis OPC, para a página atual ou para o projeto inteiro. Cada linha tem:

- o componente e a variável do simulador;
- o sentido:
  - ler do servidor: o valor do nó vai para a variável, que precisa ser ajustável;
  - escrever no servidor: a variável, que pode ser calculada, vai para o nó;
- o endereço do servidor e o NodeId;
- fator e deslocamento: destino = fator · origem + deslocamento.

O botão Procurar lista os servidores anunciados no endereço, pelo serviço FindServers, e abre a árvore de nós a partir de Objects. Para preencher a linha escolhida, clique numa variável da árvore.

As ligações ficam no próprio componente, no atributo reservado `@opc` (JSON), e viajam com ele ao copiar. A aba Atributos do usuário não mostra os atributos que começam com "@".

Durante a simulação:

- Há uma conexão por servidor. As leituras usam uma assinatura de 50 ms. As escritas vão quando o valor muda, no máximo a cada 50 ms.
- Conversão para o tipo do nó: Boolean recebe verdadeiro quando |x| ≥ 1; inteiros são arredondados e limitados à faixa do tipo; Boolean lido vale 1 ou 0. Só há acoplamento numérico.
- Nó inexistente, servidor fora do ar ou ligação de leitura para uma variável calculada geram um aviso, e a simulação segue sem aquela ligação.

## Certificados

O programa cria os próprios certificados na pasta de dados do aplicativo:

- `opcua/pki/servidor/`: certificados do servidor;
- `opcua/pki/cliente/`: certificados do cliente.

Em cada uma, `own/` tem o certificado do programa, `trusted/certs/` os certificados aceitos e `rejected/` os recusados.

Para aceitar um cliente que usa segurança (Sign ou SignAndEncrypt), mova o certificado dele de `pki/servidor/rejected/` para `pki/servidor/trusted/certs/`. Conexões sem segurança não passam por essa conferência.

O cliente do programa conecta aos servidores externos no modo None, sem assinatura nem criptografia. Por isso o servidor externo precisa oferecer esse modo.

## Onde mexer

| Parte | Arquivo |
|---|---|
| Servidor e cliente (processo principal) | `apps/desktop/electron/opcua.ts` |
| Mensagens e conferência dos dados | `apps/desktop/electron/opcua-ipc.ts` |
| Lista de variáveis e identificadores | `apps/desktop/src/opc/variables.ts` |
| Ligações do cliente | `apps/desktop/src/opc/links.ts` |
| Ponte com a simulação | `watchOpc` em `apps/desktop/src/opc/controller.ts` |
| Conversões de tipo | `apps/desktop/src/opc/convert.ts` |
