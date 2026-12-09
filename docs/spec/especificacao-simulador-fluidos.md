# Especificação para reescrita em sala limpa: simulador didático de circuitos pneumáticos, hidráulicos, elétricos e digitais

Versão 1.0, 5 de dezembro de 2026.

Documento de especificação funcional escrito do lado da especificação de um processo de sala limpa. Ele descreve o que um programa de referência faz (interface, operação, física, formatos e biblioteca de componentes) para que outra equipe, ou outra IA, escreva um programa equivalente sem ter acesso ao programa de referência, aos seus arquivos ou aos seus textos.

Arquivos que acompanham este documento:

- `especificacao-simulador-fluidos.md`: este documento.
- `anexo-a-catalogo-componentes.md`: catálogo de 768 classes de componentes com conectores, parâmetros (unidades, padrões, faixas), saídas, modelos de falha e sons. Gerado a partir dos metadados não cifrados do programa de referência.

## Sumário

- **0. Sobre este documento**: 0.1 Como a análise foi feita; 0.2 Regras de sala limpa para quem implementa; 0.3 Convenções do texto.
- **1. Visão geral do produto**: 1.1 Propósito; 1.2 Domínios técnicos; 1.3 Modos de trabalho; 1.4 Tecnologias e perfis; 1.5 Funções principais.
- **2. Arquitetura**: 2.1 Arquitetura do programa de referência (para entender o comportamento); 2.2 Arquitetura proposta para a reescrita.
- **3. Convenções físicas e de modelagem**: 3.1 Tipos de conectores e variáveis; 3.2 Condições de referência e constantes; 3.3 Nós e volumes concentrados; 3.4 Conectores abertos; 3.5 Rótulos (labels); 3.6 Identificação de componentes.
- **4. Interface principal**: 4.1 Janela principal; 4.2 Faixa de opções: páginas, grupos e atalhos; 4.3 Janela da biblioteca de componentes; 4.4 Janela do projeto; 4.5 Encaixe e ocultação automática das janelas laterais; 4.6 Cursores do mouse; 4.7 Dicas, verificação em segundo plano e zoom; 4.8 Diálogo de opções; 4.9 Unidades de exibição.
- **5. Edição de esquemas**: 5.1 Inserir, mover e copiar; 5.2 Ligar conectores; 5.3 Derivações em T; 5.4 Conexão automática; 5.5 Mover e editar linhas; 5.6 Conectores; 5.7 Editores configuráveis; 5.8 Girar, escalar, espelhar, alinhar; 5.9 Grupos e objetos macro; 5.10 Auxílios de desenho; 5.11 Elementos gráficos; 5.12 Identificação, atributos e ligações de texto; 5.13 Cotas; 5.14 Verificar desenho; 5.15 Desfazer e refazer.
- **6. Documentação técnica e funções de CAD elétrico**: 6.1 Propriedades de página e de projeto; 6.2 Quadro de desenho e editor de quadros; 6.3 Divisões de página; 6.4 Referências cruzadas e interrupções; 6.5 Linhas de condução; 6.6 Funções elétricas; 6.7 Tabelas; 6.8 Relatórios; 6.9 Diagrama funcional (diagrama trajeto-passo); 6.10 Impressão; 6.11 Importação e exportação.
- **7. Personalização, perfis, modelos e material didático**: 7.1 Modo de configuração; 7.2 Perfis do usuário; 7.3 Modelos; 7.4 Material didático; 7.5 Ajuda; 7.6 Licenças e mensagens em sala de aula.
- **8. Operação da simulação**: 8.1 Estados e comandos; 8.2 Construção do modelo; 8.3 Tempo real e câmera lenta; 8.4 Laço de simulação proposto; 8.5 Interação com componentes durante a simulação; 8.6 Parar e voltar à edição; 8.7 Retorno visual; 8.8 Avisos durante a simulação.
- **9. Instrumentos, diagramas de estado e osciloscópio**: 9.1 Instrumentos como componentes; 9.2 Instrumentos virtuais; 9.3 Diagrama de estados; 9.4 Osciloscópio.
- **10. Acoplamentos por rótulo, chaves e relés**: 10.1 Grupos de ligação permitidos; 10.2 Tipos de contato e numeração; 10.3 Régua de distância e chaves de cilindro; 10.4 Decoração automática dos contatos; 10.5 Ligação mecânica representada; 10.6 Rótulos na tela; 10.7 Relés.
- **11. Falhas e modo de reparo**: 11.1 Modelos de falha; 11.2 Configurações de falha; 11.3 Reparo durante a simulação.
- **12. GRAFCET**: 12.1 Modos; 12.2 Elementos; 12.3 Variáveis; 12.4 Expressões; 12.5 Regras de evolução; 12.6 Acoplamento com a simulação física; 12.7 Componente CLP-GRAFCET; 12.8 Monitoramento.
- **13. Comunicação externa**: 13.1 Servidor OPC UA; 13.2 Cliente OPC UA; 13.3 OPC clássico e DDE; 13.4 Módulo de E/S USB; 13.5 Outros dispositivos.
- **14. Física pneumática**: 14.1 Hipóteses gerais; 14.2 Modelo de vazão da norma ISO 6358; 14.3 Nós pneumáticos e formação de pressão; 14.4 Fonte de ar comprimido e compressores; 14.5 Componentes de seção constante; 14.6 Componentes de seção dependente da pressão; 14.7 Válvulas direcionais; 14.8 Reservatório de ar; 14.9 Linhas pneumáticas; 14.10 Cilindros pneumáticos; 14.11 Atuadores rotativos pneumáticos; 14.12 Vácuo; 14.13 Músculo pneumático; 14.14 Válvulas especiais e grupos; 14.15 Válvulas proporcionais pneumáticas; 14.16 Sensores e instrumentos pneumáticos.
- **15. Física hidráulica**: 15.1 Hipóteses gerais; 15.2 Leis de resistência; 15.3 Nó hidráulico, compressibilidade e pressão de vapor; 15.4 Bombas e grupos de acionamento; 15.5 Tanque e acumulador hidráulico; 15.6 Válvulas de seção constante; 15.7 Válvulas dependentes de pressão; 15.8 Válvulas de controle de fluxo; 15.9 Válvulas pilotadas; 15.10 Linhas e mangueiras; 15.11 Válvulas direcionais hidráulicas; 15.12 Válvulas contínuas (proporcionais e servo); 15.13 Cilindro hidráulico; 15.14 Motor hidráulico e atuador semi-rotativo; 15.15 Sensores e instrumentos hidráulicos.
- **16. Física elétrica e eletrônica**: 16.1 Rede elétrica; 16.2 Fontes; 16.3 Componentes passivos; 16.4 Bobinas, relés e solenoides de válvula; 16.5 Chaves, sensores de proximidade e proteção; 16.6 Semicondutores; 16.7 Amplificador operacional; 16.8 Instrumentos elétricos; 16.9 Máquinas elétricas e estimativa de parâmetros; 16.10 Controladores e blocos de regulação.
- **17. Lógica digital, mecânica e acoplamentos**: 17.1 Componentes digitais com sinais elétricos; 17.2 Módulo lógico de blocos de função; 17.3 Mecânica e acoplamentos; 17.4 Componentes automotivos.
- **18. Método numérico, eventos e tempo real**: 18.1 Formulação do sistema; 18.2 Integração, eventos e iteração de eventos; 18.3 Estado inicial consistente; 18.4 Tolerâncias, passos e saídas; 18.5 Tempo real, passo único e desempenho.
- **19. Formatos de arquivo**: 19.1 Visão geral; 19.2 Página de circuito: estrutura e propriedades; 19.3 Objetos do circuito, ligações e falhas; 19.4 Símbolos, camadas e animação; 19.5 Metadados das classes de componentes; 19.6 Projeto, quadros, bibliotecas, perfis e demais arquivos; 19.7 Regras de leitura e gravação.
- **20. Biblioteca de componentes**: 20.1 Organização; 20.2 Como usar o Anexo A; 20.3 Núcleo mínimo da primeira versão; 20.4 Desenho dos símbolos.
- **21. Testes de aceitação**: 21.1 Conversões e constantes; 21.2 Formação de pressão pneumática; 21.3 Formação de pressão hidráulica; 21.4 Cilindros; 21.5 Comutação de válvulas; 21.6 Relés e temporizadores; 21.7 Limiares digitais e de CLP; 21.8 Estimativa do motor DC de ímã permanente; 21.9 Viscosidade do óleo (Walther); 21.10 Proteções; 21.11 Semicondutores, lâmpadas e resistores especiais; 21.12 Controladores e amplificador operacional; 21.13 GRAFCET; 21.14 Módulo lógico e componentes digitais; 21.15 Interface e arquivos; 21.16 Desempenho.
- **22. Itens em aberto e fora do escopo**: 22.1 Divergências entre fontes do programa de referência; 22.2 Comportamentos não confirmados; 22.3 Fora do escopo.

---

## 0. Sobre este documento

### 0.1 Como a análise foi feita

O programa de referência foi examinado com ferramentas de engenharia reversa de leitura (inventário de tipos e métodos .NET, leitura de recursos embutidos, listagem de exportações e cadeias de texto das bibliotecas nativas, leitura do arquivo de ajuda e dos metadados em XML). Nada foi executado de forma intrusiva e nenhuma proteção foi contornada.

Fontes usadas, em ordem de confiança:

1. Metadados de componentes em XML não cifrado (classes, parâmetros, unidades, faixas, saídas, conectores, modelos de falha, sons, grupos de diálogo).
2. Esquema XML dos arquivos de circuito e arquivos de exemplo instalados com o programa (estrutura de dados, propriedades de simulação, valores padrão).
3. Configuração da faixa de opções (ribbon), páginas do diálogo de opções e tabela de traduções.
4. Ajuda do usuário (cerca de 2.170 páginas), incluindo os capítulos de modelos matemáticos, cujas fórmulas foram lidas e aqui reescritas.
5. Código intermediário .NET (somente para entender o fluxo: geração do modelo, chamada ao núcleo de simulação, sondagem de resultados).

A biblioteca de modelos físicos do programa de referência é distribuída cifrada e só é decifrada pela biblioteca de licenciamento. Ela **não** foi aberta. Toda a física descrita aqui vem da ajuda, dos parâmetros dos componentes e de princípios de engenharia. Onde a equação exata do programa de referência não é conhecida, o texto diz "modelo proposto" e dá uma formulação própria, coerente com os parâmetros e com o comportamento descrito.

### 0.2 Regras de sala limpa para quem implementa

1. Não abrir, executar, desmontar nem consultar o programa de referência, seus arquivos de instalação, seus arquivos de exemplo ou sua ajuda.
2. Não copiar textos, ícones, imagens, símbolos gráficos, sons, circuitos de exemplo, vídeos ou apresentações do programa de referência. Os símbolos devem ser desenhados do zero a partir das normas públicas (ISO 1219-1 para fluídica, IEC 60617 e IEEE 315 para elétrica, IEC 60848 para GRAFCET, IEC 61131-3 só como inspiração de nomes de blocos).
3. Os nomes do programa de referência e do fabricante não aparecem neste documento e não devem aparecer no produto. Os rótulos em português do Anexo A são indicativos e podem ser reescritos.
4. Identificadores de formato (nomes de elementos XML, nomes de classes e de parâmetros gravados nos arquivos) são fatos de interoperabilidade e podem ser usados para ler e gravar arquivos compatíveis. Onde um identificador contém um código de produto do fabricante ou o nome do programa de referência, ele aparece mascarado com reticências.
5. Nenhum código, tabela de dados binária ou recurso do programa de referência deve ser incorporado.

### 0.3 Convenções do texto

- **OBRIGATÓRIO**: comportamento essencial para equivalência funcional.
- **RECOMENDADO**: comportamento do programa de referência que melhora a experiência, mas pode ser simplificado.
- **OPCIONAL**: recurso secundário.
- **Modelo proposto**: formulação nossa, usada quando a equação exata do programa de referência não é conhecida. Os valores padrão dos parâmetros vêm do programa de referência e devem ser respeitados.
- Pressões: "relativa" (manométrica) e "absoluta" são sempre explícitas. A tela mostra pressões relativas.
- Números decimais com ponto quando vêm de arquivos e tabelas técnicas; nos textos, vírgula.

---

## 1. Visão geral do produto

### 1.1 Propósito

Programa de desktop para ensino técnico que permite **desenhar** esquemas segundo as normas e **simular** o seu funcionamento com animação em tempo real. O público são alunos e professores de cursos de automação, mecatrônica, hidráulica, pneumática e eletrotécnica. O programa também serve para documentação técnica simples (listas de peças, bornes, cabos, quadros de desenho, impressão e exportação).

### 1.2 Domínios técnicos

| Domínio | Conteúdo |
|---|---|
| Pneumática | Alimentação, preparação de ar, válvulas direcionais (configuráveis, mecânicas, elétricas, pneumáticas), válvulas de bloqueio e de fluxo, válvulas de pressão, pressostatos, vácuo, grupos de válvulas (temporizadores, sequenciadores, bimanual), válvulas proporcionais, atuadores (cilindros, motores, giratórios, músculo pneumático), instrumentos e sensores. |
| Hidráulica | Unidades de bombeamento, bombas fixas e variáveis, tanque, acumuladores, filtros, trocadores de calor, intensificador, válvulas direcionais, de bloqueio, de pressão (alívio, redutora, sequência, contrabalanço, cartucho), de vazão (controladora de 2 e 3 vias, divisor), proporcionais, sensoriamento de carga (load sensing), hidráulica móbil (direção hidráulica, joystick de pilotagem, blocos de comando), atuadores, instrumentos. |
| Comandos elétricos | Fontes 24 V e 0 V, chaves (contatos NA, NF, comutadores), botões, chaves com retenção, fins de curso, sensores de proximidade (magnético, indutivo, capacitivo, óptico), pressostatos, relés (simples, temporizados, contadores), solenoides de válvulas, lâmpadas, campainha, codificador de deslocamento, controladores (PID, de estado, comparador), cartão de valores de referência, gerador de funções. Simbologia IEC e ANSI. |
| Eletrotécnica e eletrônica | Fontes CC e CA, trifásico, componentes passivos, semicondutores, amplificador operacional, instrumentos (ohmímetro, osciloscópio, wattímetros, medidor de energia), proteções (disjuntores, fusível, DR, relé de proteção de motor, relé de segurança), máquinas elétricas (CC, universal, capacitor, assíncrona, síncrona), elementos de controle, instalação elétrica predial, eletrônica automotiva. |
| Técnica digital | Constantes, entradas, saídas, portas lógicas, flip-flops, monoestáveis, somadores, contadores, registradores, display de 7 segmentos, funções especiais de relé programável (temporizadores, contadores, relógios), módulo lógico encapsulado. |
| GRAFCET | Etapas, transições, ações, sincronização, GRAFCET parcial, macroetapas, ordens de forçamento, componente CLP vinculado a um GRAFCET. |
| Mecânica | Conexão mecânica rotativa (eixo), régua de distância acoplada a cilindros, cames, ligações mecânicas tracejadas entre contatos. |
| E/S externa | Portas de entrada e saída para um módulo de E/S USB, OPC clássico e DDE, além de OPC UA servidor e cliente para todas as variáveis. |

### 1.3 Modos de trabalho

- **Modo de edição**: desenho do esquema, ajuste de parâmetros, documentação. Cursor em forma de seta.
- **Modo de simulação**: o desenho fica bloqueado; o usuário interage com o circuito como numa bancada (aciona botões, abre válvulas, gira potenciômetros). Cursor em forma de mão sobre componentes acionáveis.

### 1.4 Tecnologias e perfis

- Na inicialização, se mais de uma tecnologia estiver instalada (pneumática, hidráulica, elétrica e eletrônica), o programa pergunta quais serão usadas na sessão, lembra a última escolha e permite criar atalhos com a combinação pré-selecionada. Cada tecnologia ativa ocupa uma licença enquanto o programa estiver aberto. **OPCIONAL** na reescrita (depende do modelo comercial); recomenda-se manter o conceito de "tecnologias ativas" porque ele filtra a biblioteca e os menus.
- **Perfis de usuário** (seis perfis prontos: especialista, padrão, fundamentos de pneumática, fundamentos de hidráulica, fundamentos de corrente contínua, mecatrônica básica). Um perfil define: faixa de opções visível, atalhos, itens da biblioteca ocultos, parâmetros visíveis nos diálogos, páginas do diálogo de opções e seleção de circuitos de exercício. Perfis podem ser criados, exportados e distribuídos. **RECOMENDADO**.
- Um mesmo código serve a uma edição só de desenho (sem simulação). **OPCIONAL**.

### 1.5 Funções principais

1. Biblioteca hierárquica de símbolos com busca.
2. Editor vetorial orientado a conectores: linhas ortogonais automáticas, derivações em T automáticas, conexão automática, grade e encaixe.
3. Válvulas direcionais e cilindros configuráveis por editor gráfico.
4. Projetos com várias páginas, atributos herdados, quadros de desenho, divisões de página, referências cruzadas, relatórios.
5. Simulação física acoplada multidomínio em tempo real, com animação de linhas e componentes.
6. Instrumentos reais e virtuais, exibição de grandezas, diagramas de estado, osciloscópio.
7. Falhas configuráveis e modo de reparo para exercícios de diagnóstico.
8. GRAFCET desenhado, observado ou controlando a simulação.
9. Comunicação com CLPs e outros programas (OPC UA, OPC clássico, DDE, módulo de E/S USB).
10. Material didático: descrições de componentes, ilustrações em corte, animações, filmes, apresentações.

---

## 2. Arquitetura

### 2.1 Arquitetura do programa de referência (para entender o comportamento)

O programa de referência tem três camadas:

1. **Aplicação de desktop** (.NET Framework 4.8, Windows Forms). Contém o editor, a interface com faixa de opções, a gestão de projetos, os relatórios, a impressão, as interfaces de comunicação e o gerador de modelo. Bibliotecas de terceiros usadas pela aplicação, por função:
   - interface: componentes comerciais de faixa de opções, barras, grades e editores;
   - navegador embutido para ajuda e material didático (dois motores, um baseado em Chromium e outro no componente web do sistema);
   - PDF: biblioteca de geração de PDF;
   - grades de tabela: componente de grade editável;
   - compactação: biblioteca ZIP e GZIP;
   - imagens: decodificadores JPEG, TIFF e PNG;
   - DDE: biblioteca cliente e servidor DDE;
   - OPC: kit OPC clássico e SDK OPC UA;
   - autenticação de licenças online: biblioteca de login de conta;
   - licenciamento local: dongle ou licença em software;
   - hardware: drivers USB serial para o módulo de E/S, leitura de controles de jogo (DirectInput e XInput) e de mouse 3D.
2. **Núcleo de simulação nativo** (biblioteca C++ de 64 bits). É um compilador e simulador completo de uma linguagem de modelagem acausal orientada a objetos, baseada em equações (a mesma família de linguagem usada em ferramentas de modelagem de sistemas físicos). O núcleo:
   - lê o texto do modelo, faz análise sintática, instancia as classes e "achata" a hierarquia;
   - substitui variáveis apelido (equações do tipo `a = b`), monta o grafo de blocos conectados, ordena as equações em forma triangular por blocos (BLT), aplica "tearing" em blocos algébricos, identifica estados, variáveis de modo (discretas) e variáveis de atraso;
   - escolhe um integrador. Disponíveis: Euler explícito, Euler implícito embutido, trapézio embutido, Dormand-Prince 5(4) e 8(5,3), Adams e BDF (família CVODE), LSODE Adams e BDF, LSODA (troca automática rígido e não rígido), LSODES e LSODAR (com raízes), RADAU5, DASPK e IDA (DAE), um integrador interpretado e um com compilação JIT. O modo "automático" escolhe em tempo de execução. Sistemas lineares esparsos usam um solver direto esparso paralelo;
   - expõe uma API de cerca de 55 funções: criar espaço de trabalho, carregar biblioteca, instanciar modelo, definir opções do integrador, definir tempo inicial, iniciar, pausar, parar (assíncrono e síncrono), alterar valores durante a execução, ler resultados, preparar saídas, definir variáveis observadas, preparar e ler plotadores (com janela de visualização, fator de escala e simplificação de pontos), osciloscópio, instrumentos de medição, analisar expressões de GRAFCET (variável, relação, ordem de forçamento), salvar e restaurar o estado completo do sistema, e funções auxiliares para estimar parâmetros internos de máquinas elétricas (motor de indução trifásico, síncrono, motor com capacitor, motores CC).
3. **Biblioteca de modelos** própria (cerca de 770 classes de componentes) escrita nessa linguagem de modelagem, distribuída cifrada, mais uma biblioteca nativa de funções e algoritmos pré-compilados usados pelos modelos (por exemplo: vazão em bocal, potência com expoente regularizado, correntes de diodo e diodo Zener, área de passagem por posição, tensões a partir de máscara de bits, lógica de tiristor, temporizadores de relé programável, temporizador de limpador de para-brisa).

Fluxo de início de uma simulação no programa de referência:

1. A aplicação percorre a página (ou todas as páginas do projeto) e **gera o texto de um modelo**: um modelo principal que importa a biblioteca, declara uma classe por página com o ambiente (temperatura e pressão atmosférica) e o fluido (temperatura inicial, viscosidades e densidades a 40 °C e 100 °C, módulo de compressibilidade, calor específico), instancia cada componente com os parâmetros do desenho como modificadores, e escreve uma seção de equações com as conexões entre conectores.
2. Conectores livres recebem um terminador automático: pneumático vira escape para a atmosfera, hidráulico vira tampão (volume fechado), elétrico vira terminação sem corrente, rotacional vira eixo livre, entrada digital vira nível baixo.
3. Linhas não ideais recebem uma resistência entre as extremidades (laminar na hidráulica, linear na pneumática) ou um modelo de tubo longo, conforme a propriedade da linha e a opção "linhas ideais".
4. Rótulos (labels) geram equações que ligam componentes sem linha desenhada: solenoide com válvula, relé com contatos, régua de distância com chaves, potenciais com potenciais, canais de osciloscópio.
5. GRAFCETs viram equações discretas (variáveis de etapa com valor anterior, ações, temporizações).
6. Cria-se o espaço de trabalho, carrega-se a biblioteca, instancia-se o modelo, definem-se as opções (método automático, tolerâncias relativa e absoluta de 1e-8, tempo inicial, tempo final praticamente infinito), preparam-se as saídas (lista das variáveis observadas pela animação e pelos instrumentos) e inicia-se a simulação de forma assíncrona.
7. Durante a execução, a interface **sonda** periodicamente os resultados, anima o desenho e envia alterações de valores (cliques, controles deslizantes, entradas externas) ao núcleo.

### 2.2 Arquitetura proposta para a reescrita

A reescrita não precisa reproduzir o compilador de linguagem de modelagem. A recomendação é:

```
+--------------------------------------------------------------+
| Interface (editor, faixa, diálogos, animação, instrumentos)   |
+--------------------------------------------------------------+
| Documento: projeto -> páginas -> objetos (componentes, linhas, |
| textos, grupos, quadros, relatórios)                          |
+--------------------------------------------------------------+
| Montador de rede: conectores -> nós; rótulos -> acoplamentos;  |
| terminadores automáticos; verificação de desenho              |
+--------------------------------------------------------------+
| Núcleo de simulação: componentes com equações locais,         |
| sistema global F(t, x, x', y, m) = 0, integrador implícito    |
| com eventos, lógica discreta (relés, digital, GRAFCET)        |
+--------------------------------------------------------------+
| Laço de tempo real em thread própria + fila de comandos       |
| (iniciar, pausar, passo, alterar valor) + buffer de saídas     |
+--------------------------------------------------------------+
| E/S externa: OPC UA, (OPC clássico, DDE), módulo USB, joystick |
+--------------------------------------------------------------+
```

Decisões recomendadas:

1. **Modelagem por componentes com conectores do tipo esforço e fluxo** (pressão e vazão, tensão e corrente, velocidade angular e torque). Cada componente declara variáveis internas, estados e resíduos de equação, e fornece as derivadas parciais locais (jacobiano analítico ou por diferenças automáticas).
2. **Nós**: todos os conectores ligados por linhas ideais e derivações em T formam um nó com um único valor de esforço; a soma dos fluxos que entram nos componentes é zero (elétrico) ou alimenta a capacitância do nó (fluídico, com volume concentrado).
3. **Integrador**: BDF de ordem e passo variáveis (como os da família IDA ou DASSL) ou Radau IIA, com solução de Newton e fatoração LU esparsa. Localização de eventos por funções de cruzamento de zero. Reinicialização consistente após eventos.
4. **Lógica discreta** (posições de válvula, relés, contatos, portas lógicas, GRAFCET) tratada como variáveis de modo que só mudam em eventos, com iteração até ponto fixo a cada evento.
5. **Tempo real**: uma thread de simulação avança o tempo simulado até o alvo dado pelo relógio de parede dividido pelo fator de câmera lenta; a interface lê instantâneos a 25 a 60 quadros por segundo.
6. **Unidades SI internas** em todo o núcleo. Conversões apenas na interface e nos arquivos.

---

## 3. Convenções físicas e de modelagem

### 3.1 Tipos de conectores e variáveis

| Tipo de conector | Variável de esforço | Variável de fluxo | Unidade interna do programa de referência | Unidade de tela padrão |
|---|---|---|---|---|
| Pneumático | pressão absoluta | vazão mássica | MPa e g/s | bar (relativa) e l/min (condição normal física) |
| Hidráulico | pressão | vazão volumétrica | MPa e l/min | bar e l/min |
| Elétrico | potencial | corrente | V e A | V e A |
| Digital | nível lógico | nenhum | 0 ou 1 | Lo ou Hi |
| Mecânico rotacional | velocidade angular | torque | 1/s e N·m | 1/min e N·m |
| Mecânico linear (régua) | posição | nenhum | mm | mm |
| GRAFCET | ligação lógica entre elementos | nenhum | não se aplica | não se aplica |

Regras:

- **OBRIGATÓRIO**: só conectores do mesmo tipo podem ser ligados quando a opção "permitir ligações somente entre conectores do mesmo tipo" estiver ativa (padrão). A verificação do desenho acusa "ligações incompatíveis".
- **Sinal das grandezas de fluxo**: positivo quando o meio ou a corrente **entra** no componente pelo conector, negativo quando **sai**. Esta convenção vale para a exibição de valores nos conectores. Exemplo: uma fonte de ar que fornece 1 g/s mostra -1 g/s (ou cerca de -46,41 l/min) no seu conector.
- Valores muito próximos de zero são mostrados como "> 0" ou "< 0" em vez do número.
- Em pneumática todos os modelos usam pressão absoluta; a tela mostra pressão relativa à pressão atmosférica da página (padrão 1000 hPa). Em hidráulica, recomenda-se trabalhar internamente com pressão absoluta também, para tratar pressão de vapor e cavitação de forma uniforme.

### 3.2 Condições de referência e constantes

| Grandeza | Valor | Uso |
|---|---|---|
| Temperatura de referência técnica T0 | 293,15 K (20 °C) | Temperatura constante do ar na pneumática |
| Pressão de referência técnica p0 | 100 000 Pa (1 bar) | Condição técnica normal da norma de vazão pneumática |
| Constante do ar R | 288 J/(kg·K) | Equação de estado isotérmica |
| Densidade do ar na condição técnica ρ0 | 1,1845 kg/m³ | Fórmulas de vazão |
| Condição normal física | 273,15 K e 101 325 Pa, ρn = 1,293 kg/m³ | Conversão de vazão mássica em l/min |
| Fator de conversão | q [l/min] = 46,405 · ṁ [g/s] | Exibição de vazões pneumáticas |
| Aceleração da gravidade g | 9,81 m/s² | Cilindros e cargas |
| Pressão atmosférica padrão da página | 1000 hPa | Ambiente |
| Temperatura ambiente padrão | 20 °C | Ambiente (NTC, disjuntores, fluidos) |
| Fluido hidráulico padrão | óleo mineral de viscosidade ISO VG 22 | Hidráulica |
| Densidade do óleo padrão | 865 kg/m³ (40 °C e 100 °C no arquivo); a ajuda cita 870 kg/m³ para converter resistências | Hidráulica |
| Viscosidade cinemática | 22 mm²/s a 40 °C, 4,4 mm²/s a 100 °C | Hidráulica |
| Módulo de compressibilidade equivalente | 1,8·10⁹ Pa no arquivo de exemplo; a ajuda dos modelos cita 1,4·10⁹ Pa | Hidráulica (deixar configurável, padrão 1,4·10⁹ Pa nos testes da seção 21) |
| Calor específico do óleo | 2,1 kJ/(kg·K) | Modelos térmicos opcionais |
| Pressão de vapor relativa do óleo | -0,999·10⁵ Pa | Limite inferior de pressão hidráulica |
| Volume concentrado pneumático por nó | 10⁻⁶ m³ (1 cm³) | Formação de pressão nos nós |
| Volume concentrado hidráulico por nó | 10⁻⁴ m³ (0,1 l) | Formação de pressão nos nós |

### 3.3 Nós e volumes concentrados

**OBRIGATÓRIO**:

- Linhas e derivações em T são ideais por padrão: mesma pressão em todos os conectores ligados, sem perda de carga, sem volume e sem massa de fluido.
- Cada nó fluídico recebe um volume concentrado. Na pneumática a pressão do nó evolui pela equação isotérmica `dp/dt = (R · T0 / V) · Σ ṁ_entrando`. Na hidráulica, `dp/dt = (E' / V) · Σ q_entrando`. Componentes com câmaras (cilindros, acumuladores, fonte de ar com volume) somam o seu próprio volume ao do nó ou mantêm um estado de pressão próprio.
- Uma linha pode deixar de ser ideal quando o usuário escolhe um modelo físico na sua janela de propriedades (tubo curto com resistência, mangueira, tubo longo). A opção global "tratar linhas de conexão como ideais" faz o simulador ignorar esses modelos.

### 3.4 Conectores abertos

**OBRIGATÓRIO**, com aviso antes de iniciar a simulação:

| Tipo | Comportamento de um conector livre |
|---|---|
| Pneumático | aberto para a atmosfera, como se houvesse um escape livre (a verificação do desenho avisa "conectores pneumáticos abertos"). O usuário pode colocar silenciador ou bujão no próprio conector para evitar o aviso. |
| Hidráulico | fechado (tampão); o fluido não sai. Aviso de "conectores hidráulicos abertos". O usuário pode colocar bujão. |
| Elétrico | sem ligação, corrente zero. Aviso de "conectores elétricos abertos". |
| Digital | entrada livre lida como nível baixo. Aviso de "conectores digitais abertos". |
| Rotacional | eixo livre sem carga. |

### 3.5 Rótulos (labels)

Um rótulo é um texto curto (até 32 caracteres) que liga componentes sem linha desenhada. **OBRIGATÓRIO**:

| Ligação | Origem | Destino | Efeito |
|---|---|---|---|
| Solenoide | bobina de válvula no esquema elétrico | lado elétrico (esquerdo ou direito) de uma válvula com acionamento por solenoide | a bobina energizada aciona aquele lado da válvula |
| Bobina proporcional | solenoide proporcional ou amplificador | válvula proporcional | a corrente ou a tensão comanda a posição do carretel |
| Relé | bobina de relé | contatos NA, NF e comutadores | a bobina atuada comuta os contatos |
| Contatos mecânicos | botão ou chave | outras chaves com o mesmo rótulo | acionar uma aciona todas |
| Régua de distância | marca na régua de um cilindro (com posição inicial e final) | fins de curso, sensores de proximidade, válvulas acionadas por rolete | a chave fica acionada enquanto a haste está na faixa |
| Codificador de deslocamento | cilindro com a opção de medição | codificador | tensão proporcional à posição |
| Pressostato | conversor pneumático-elétrico ou sensor de pressão | contato elétrico | o contato comuta quando a pressão passa do limiar |
| Potencial e interrupção | potencial com identificação | outro potencial com a mesma identificação, inclusive em outra página | mesmo nó elétrico |
| Osciloscópio | identificação de outro osciloscópio | canal 2, 3 ou 4 | o canal mostra a tensão medida pelo outro |
| E/S universal | componente de E/S | canal do distribuidor multipinos | entrada ou saída digital |

O programa reconhece automaticamente o tipo de chave pelo rótulo e pela forma de acionamento e acrescenta o símbolo adequado ao contato (retardo na ligação, retardo no desligamento, acionamento mecânico, acionamento por pressão). Assim o usuário usa só os símbolos simples de contato. **RECOMENDADO**.

Avisos ligados a rótulos: rótulo sem par, rótulo que liga uma válvula comum a um solenoide proporcional ou o contrário, rótulos duplicados.

### 3.6 Identificação de componentes

- Ao inserir ou copiar, cada componente recebe uma identificação automática única que começa com "?" (por exemplo `?2138`). O usuário pode trocá-la. Identificações automáticas não aparecem nas listas de ligação de atributos nem nas variáveis acessíveis por OPC UA e GRAFCET. Aviso de identificação duplicada.
- Formatos de designação configuráveis por página ou projeto. Padrão fluídico `[%IN%-][%CT%][%CM%][:%CN%]` e padrão elétrico `[=%IN%][+%LC%][-%CM%][:%CN%]`, em que os campos são: instalação, contador, código do componente, local e conector. Formato de referência cruzada padrão `[/%PN%][.%CL%]` (página e coluna).

---

## 4. Interface principal

### 4.1 Janela principal

**OBRIGATÓRIO**. A janela principal tem, de cima para baixo:

1. **Faixa de opções** (ribbon) com páginas de comandos (seção 4.2). Existe uma opção para trocar a faixa por menus clássicos (OPCIONAL).
2. **Barra de acesso rápido** acima ou abaixo da faixa: Salvar (Ctrl+S), Desfazer (Ctrl+Z), Refazer (Ctrl+Y), Verificar desenho (F6), Conectar automaticamente (Shift+A), Camadas de desenho, Janelas, seleção de Perfil. O usuário pode acrescentar comandos.
3. **Área de trabalho** com documentos em janelas filhas (uma janela por página aberta). Comandos de janela: nova janela para a mesma página, janela de visão geral (miniatura navegável), organizar sobrepostas, lado a lado na vertical, lado a lado na horizontal, lista de janelas, fechar todas. Opção para abrir arquivos já maximizados.
4. **Janela da biblioteca** (encaixada à esquerda por padrão) e **janela do projeto** (encaixada à direita quando há projeto aberto). Ver 4.3 a 4.5.
5. **Barra de status** com dois campos de informação (mensagens contextuais, coordenadas, estado da simulação e porcentagem do tempo real atingida durante a simulação) e, à direita, os controles de zoom: mostrar tudo, 100 %, zoom por área, última vista, controle deslizante de zoom e campo de texto com o valor.

### 4.2 Faixa de opções: páginas, grupos e atalhos

Os nomes abaixo são descritivos; a reescrita pode usar outros. Atalhos entre parênteses são os do programa de referência e devem ser mantidos (**RECOMENDADO**), porque os usuários os conhecem de outros programas.

| Página | Grupo | Comandos |
|---|---|---|
| Arquivo | Arquivos | Novo (Ctrl+N), Abrir (Ctrl+O), Circuitos de exercício, Salvar (Ctrl+S), Salvar tudo, Salvar como, Imprimir (Ctrl+P) |
| | Fechar | Fechar arquivo (Ctrl+W), Fechar projeto |
| | Importar e exportar | Importar DXF, Exportar, Salvar como biblioteca de símbolos |
| Início | Área de transferência | Colar (Ctrl+V), Copiar (Ctrl+C), Recortar (Ctrl+X) |
| | Seleção | Propriedades, Selecionar tudo (Ctrl+A), Excluir (Del) |
| | Agrupamento | Agrupar (Ctrl+G), Criar objeto macro (Ctrl+M), Desagrupar ou desfazer macro (Ctrl+U), Criar referência cruzada |
| | Girar | Girar 90° à esquerda, Girar 90° à direita |
| | Espelhar | Espelhar na horizontal, Espelhar na vertical |
| | Alinhamento | Esquerda, centro horizontal, direita, topo, centro vertical, base |
| | Camadas | Camadas de desenho |
| | Zoom | Mostrar tudo (End), 100 % (Home), Zoom por área, Última vista (Backspace) |
| Simulação | Execução | Parar (F5), Iniciar (F9), Pausar (F8), Redefinir, Retroceder, Passo único, Simular até mudança de estado, Avançar |
| | Instrumentos virtuais | Instrumento universal, Voltímetro, Amperímetro, Manômetro, Medidor de vazão |
| | Reparo | Modo de reparo (botão de estado) |
| | Falhas | Lista de configurações de falha, Gerenciar configurações de falha |
| | OPC | Ativar servidor OPC UA (botão de estado, desligado por padrão) |
| Inserir | Geral | Texto, Imagem |
| | Desenho | Linha, Retângulo, Círculo, Elipse, Polilinha |
| | Símbolo | Localizar símbolo (F3) |
| | Ligação | Linha de condução, Interrupção ou potencial |
| | Elétrica | Borne, Vários bornes, Cabo |
| | Contatos | Ligar contatos mecanicamente, Desfazer ligação mecânica |
| | Listas | Tabela, Relatório |
| | Cotas | Horizontal, Vertical, Alinhada, Angular, Bandeira |
| Seleção | Geral | Somente a camada ativa, Proteger textos de conectores |
| | Tipos de objeto | Todos, Componentes principais, Elementos secundários, Linhas de conexão, Conectores, Identificações de componentes, Identificações de linhas, Identificações de conectores, Identificações de cabos, Textos, Atributos, Bornes, Cabos, Linhas de desenho, Retângulos, Elipses, Polilinhas, Imagens, Tabelas e relatórios |
| | Camadas | Camada ativa da seleção |
| Editar | Propriedades | Permitir rotação (R), Permitir escala (S), Editar polilinha (Shift+P), Editar lista ou tabela, Conectar automaticamente (Shift+A) |
| | Encaixe | Extremidade, Ponto médio de linha, Interseção, Centro, Grade, Conector |
| | Cor e estilo | Cor, Estilo de linha, Espessura, Início de linha, Fim de linha |
| | Derivação em T | Representação padrão da derivação (círculo cheio ou cruzamento simples) |
| Exibir | Descrições de conectores | Nenhuma (Alt+C), Somente selecionados (Shift+C), Todas (C) |
| | Direção de bornes | Nenhuma (Alt+T), Somente selecionados (Shift+T), Todas (T) |
| | GRAFCET | Opções por elemento, Usar designação quando existir, Sempre mostrar fórmula |
| | Opções de exibição | Valores de grandezas, Sentido do fluxo, Animação do fluxo, Setas de referência, Numeração de caminhos de corrente (N), Imagens de contatos (Shift+I) |
| Vista | Auxílios | Bordas de página, Grade (G), Réguas (Shift+U), Divisões de página (Shift+D) |
| | Janelas | Nova janela, Visão geral, Sobrepostas, Vertical, Horizontal, Lista de janelas, Fechar todas, Mostrar biblioteca, Mostrar projeto |
| Página | Desenho | Verificar desenho (F6) |
| | Gerenciar | Réguas de bornes da página, Cabos da página |
| | Propriedades | Quadro de desenho, Tamanho do desenho, Camadas (Ctrl+L), Propriedades |
| Projeto | Páginas | Nova página, Adicionar página existente, Remover página, Renumerar páginas |
| | Gerenciar | Réguas de bornes, Cabos, Referências cruzadas |
| | Propriedades | Quadro de desenho, Camadas, Propriedades |
| Didática | Material | Descrição do componente, Material didático por tecnologia (pneumática, hidráulica, elétrica), Mostrar explicações didáticas, Circuitos de exercício |
| | Apresentação | Apresentações, Apresentação estendida, Início, Anterior, Próximo |
| | Mensagens | Iniciar conversa, Enviar página atual, Mensagens, Propriedades da conversa (OPCIONAL, ver 7.6) |
| Biblioteca | Adicionar | Nova biblioteca, Adicionar biblioteca existente, Adicionar pasta de símbolos |
| | Biblioteca ativa | Ordenar alfabeticamente, Renomear, Fechar |
| | Unidades | Configurar unidades de exibição |
| Gerenciar | Modelos | Gerenciar modelos |
| | Opções | Opções, Restaurar configurações padrão |
| | Perfis | Lista de perfis, Novo perfil, Salvar perfil como, Editar perfil, Modo de configuração |
| | Licenças | Informações de licença, Gerenciar licenças |
| Ajuda | Ajuda | Conteúdo (F1), Vídeos |
| | Versão | Procurar atualizações, Histórico de versões, Sobre |

Regras:

- A faixa é **personalizável** (RECOMENDADO): o usuário pode acrescentar, remover, mover, criar e renomear páginas, grupos e comandos, escolher ícone grande ou pequeno, restaurar o padrão, importar e exportar a configuração e atribuir, remover ou restaurar atalhos. A configuração faz parte dos perfis (seção 7.2).
- Atalhos de uma letra (R, S, C, T, G, N) só valem quando o foco está na área de desenho e não há campo de texto em edição.
- Comandos de edição ficam desabilitados durante a simulação, exceto os de vista, zoom, exibição e instrumentos.

### 4.3 Janela da biblioteca de componentes

**OBRIGATÓRIO**:

- Cada biblioteca aberta é uma aba. A biblioteca padrão contém todos os componentes das tecnologias ativas, organizados em árvore (por exemplo: Pneumática > Alimentação; Pneumática > Válvulas > Válvulas direcionais configuráveis; Hidráulica > Atuadores; Elétrica > Sensores).
- Clicar no nome de um grupo expande ou recolhe o grupo. Menu de contexto: modo de vista, mostrar todos os símbolos, expandir tudo, recolher tudo.
- Campo de busca no topo da biblioteca. Termos separados por vírgula ou espaço, sem diferenciar maiúsculas, em qualquer ordem. Opção de **busca aproximada** (tolerância a erros de digitação e variações de grafia).
- Tamanho dos ícones configurável (pequeno, médio, grande).
- **Arrastar** um símbolo para a página insere o componente. Um duplo clique também pode inserir no centro da vista.
- Bibliotecas que não podem ser modificadas mostram um cadeado na aba: a biblioteca padrão (fora do modo de configuração), pastas de símbolos sem permissão de escrita.
- **Bibliotecas do usuário** (arquivo próprio): criar, renomear, fechar, ordenar. Menu de contexto: copiar, colar (aceita símbolos e subcircuitos inteiros), excluir, renomear o texto sob o símbolo, adicionar símbolos existentes a partir de arquivos, copiar para outra biblioteca aberta e editável, criar subpasta.
- **Pastas de símbolos**: uma pasta do disco com arquivos de símbolo é mostrada como biblioteca.
- O comando "Salvar como biblioteca de símbolos" gera uma biblioteca a partir da página atual.

**Diálogo Localizar símbolo** (F3): campo de busca com as mesmas regras; dois resultados lado a lado, à esquerda a árvore da biblioteca só com os ramos que contêm resultados, à direita a lista alfabética; pré-visualização do símbolo selecionado; OK ou duplo clique prende o símbolo ao cursor e um clique esquerdo o posiciona na página.

### 4.4 Janela do projeto

**OBRIGATÓRIO**:

- Árvore com o nó do projeto no topo, pastas (nós intermediários) e páginas. Pastas servem para separar, por exemplo, esquemas fluídicos, comandos elétricos e listas.
- Nós e pastas podem ser reordenados arrastando com o mouse; com Ctrl pressionado, as setas do teclado movem o nó selecionado.
- Cada nó herda os atributos e as propriedades do nó pai (quadro de desenho, camadas, formatos de designação, referências cruzadas, propriedades físicas). Um nó pode sobrescrever o que herdou.
- Menu de contexto do projeto: nova página, adicionar página existente, remover, propriedades, gerenciar réguas de bornes, cabos e referências cruzadas.
- Menu de contexto de uma página: abrir (também com duplo clique), fechar janelas daquela página, excluir, renomear (muda a descrição), propriedades, renumerar páginas.
- **Renumerar páginas**: prefixo, número inicial, sufixo, quantidade de dígitos com zeros à esquerda, opção "somente este nó" (sem ela, renumera também as subpastas).
- Opção de janela de pré-visualização da página selecionada na árvore.
- Desde a versão atual do programa de referência, todo circuito vive num projeto; páginas avulsas antigas ainda abrem e podem ser editadas. Opção "abrir páginas avulsas como projeto".

### 4.5 Encaixe e ocultação automática das janelas laterais

**RECOMENDADO**: as janelas de biblioteca e projeto podem ser desencaixadas arrastando a barra de título, flutuar livremente, ser encaixadas de novo em qualquer lateral (inclusive ambas no mesmo lado, como abas) e usar ocultação automática: um clique na aba vertical recolhe a janela; passar o mouse sobre a aba a mostra; ao voltar para a área de desenho ela se recolhe sozinha; outro clique na aba fixa a janela. Larguras, lado e aba ativa são lembrados entre sessões.

### 4.6 Cursores do mouse

**OBRIGATÓRIO** (o formato do cursor é a principal pista de operação):

| Situação | Cursor |
|---|---|
| Modo de edição, sobre área livre ou componente | seta |
| Sobre um conector livre | cruz fina (mira) |
| Arrastando uma linha e sobre um conector de destino válido | cruz fina destacada |
| Sobre um conector que já tem linha | sinal de proibido; a linha não é criada |
| Movendo objetos | cruz com setas |
| Copiando objetos (Shift pressionado ou arrasto para outra janela) | cruz com setas e sinal de mais |
| Sobre um segmento de linha que pode ser deslocado | cursor de deslocamento de segmento |
| Edição de polilinha, sobre um vértice | cursor de mover vértice |
| Edição de polilinha, sobre um segmento sem vértice | cursor de inserir vértice |
| Modo de simulação, em geral | mão |
| Modo de simulação, sobre um componente que pode ser acionado (botão, chave, válvula manual) | mão com o dedo indicador apontando |
| Modo de simulação, sobre um componente com ajuste contínuo (regulador, válvula de fluxo, potenciômetro) | símbolo de controle deslizante |
| Modo de reparo (seção 11) | cursor de ferramenta de reparo |

### 4.7 Dicas, verificação em segundo plano e zoom

- Dica (tooltip) com as principais propriedades do componente sob o mouse (opção).
- **Verificação em segundo plano** (RECOMENDADO): enquanto o usuário desenha, o programa roda as verificações da seção 5.14 e marca os objetos com problema; a dica mostra o aviso.
- Zoom com a roda do mouse combinada com uma tecla configurável (por exemplo Ctrl), com opção de inverter o sentido. Sem a tecla, a roda rola a página. Home = 100 %, End = mostrar tudo, Backspace = última vista, zoom por área desenhando um retângulo.

### 4.8 Diálogo de opções

**OBRIGATÓRIO** nas páginas marcadas com (O); demais RECOMENDADO. Todas as opções são gravadas por usuário. O botão "Redefinir" de cada página volta ao padrão.

| Página | Opções |
|---|---|
| Geral (O) | Idioma do programa; menus no estilo clássico; manter diálogos de propriedades abertos (não modais); desfazer comum a todas as páginas do projeto; abrir páginas avulsas como projeto; perguntar se deve salvar alterações do perfil; procurar atualizações ao iniciar |
| Salvar (O) | Compactar arquivos (padrão ligado; desligado grava XML legível, útil para controle de versão); criar cópia de segurança; verificar a gravação relendo o arquivo; criar pasta para cada projeto novo; incorporar imagens no arquivo; guardar o caminho de origem das imagens |
| Pastas | Modelos de projeto, projetos, bibliotecas, quadros de desenho, perfis, relatórios definidos pelo usuário, circuitos, apresentações, filmes didáticos |
| Ligações de conectores (O) | Conectar automaticamente na horizontal e na vertical, separadamente para pneumática, hidráulica, elétrica, digital e GRAFCET; permitir ligação somente entre conectores do mesmo tipo; renomear automaticamente interrupções e potenciais ligados (sempre, perguntar, nunca) |
| Avisos (O) | Verificação em segundo plano; dica de aviso; lista de avisos que podem ser ligados ou desligados um a um (seção 5.14) |
| Aparência | Fonte padrão; espessura de traço padrão e unidade; dica de propriedades; moldura em volta da identificação fluídica; mostrar raio de encaixe; moldura em volta da identificação elétrica; mostrar número do contato; mostrar contato NA atuado como NF; tecla do zoom; inverter roda; largura, unidade e estilo da grade (pontos ou linhas); pré-visualização na árvore do projeto |
| Aparência do projeto | Mostrar saltos de linha; permitir vários atributos numa linha de texto e separador; numeração das portas digitais começando em 1; numeração das portas digitais e analógicas do módulo de E/S começando em 1 |
| Referências cruzadas | Até seis componentes, cada um com prefixo, conteúdo (número da página, página, coluna, linha, conector alvo, objeto alvo, identificação) e sufixo; pré-visualização |
| Textos | Fonte e tamanho para identificação de componente, de linha, de borne, de cabo, de conector, para textos inseridos automaticamente, texto padrão, referências cruzadas e cotas |
| Cotas | Camada padrão; cota automática; unidade de comprimento e de ângulo; mostrar unidade; casas decimais; fator de escala |
| Camadas | Tabela padrão das 256 camadas (seção 5.10) |
| Simulação (O) | Fator de câmera lenta (1:n, padrão 1); sincronizar com a tela; tratar linhas de conexão como ideais (padrão ligado) |
| OPC e DDE | Porta do servidor OPC UA (padrão 4840, endereço `opc.tcp://localhost:4840`); identificadores numéricos ou textuais de nó; identificadores detalhados começando pela descrição do projeto; habilitar servidor OPC; gravar arquivo com a lista de nós; nome do servidor DDE; habilitar DDE (desligado por padrão) |
| Ambiente (O) | Temperatura ambiente e pressão atmosférica, com valor, faixa e unidade |
| Fluido (O) | Tipo de fluido (lista de óleos prontos); temperatura inicial; densidade e viscosidade cinemática a 40 °C e a 100 °C; calor específico; módulo de compressibilidade para simulação |
| Cores das linhas (O) | Pneumática sem pressão, com pressão, com vácuo; hidráulica sem pressão, com pressão, com pressão de vapor; elétrica sem corrente, com corrente; digital nível baixo e alto; opção de colorir linhas elétricas pelo potencial |
| GRAFCET (O) | Modo (somente desenho, observação, controle); cores de etapa ativa, transição habilitada, ação ativa, ação aguardando, ação com condição falsa; monitoramento; pausar a simulação quando uma ação de monitoramento falhar; tocar som quando falhar |
| Som | Habilitar som; para chave ou contato, relé, válvula, cilindro e campainha: ligar ou desligar e escolher o arquivo de som |

Opções internas também persistidas (sem página própria no diálogo, controladas por comandos): grade visível, réguas, divisões de página, bordas, encaixes, modos de rotação e escala, proteção de textos de conectores, posição e tamanho das janelas, coluna da busca, colar preso ao cursor, mover textos de forma inteligente, recarregar arquivo alterado externamente, travar arquivos abertos para impedir edição simultânea, intervalo de saída da simulação, mostrar animação e sentido do fluxo, casas decimais dos valores, ignorar faixa de valores dos parâmetros, sistema de unidades, quais grandezas exibir (força, velocidade, aceleração, abertura, vazão, pressão, tensão, corrente, rotação) e unidade padrão de cada grandeza (força, massa, velocidade, aceleração, pressão, vazão pneumática, vazão hidráulica, tensão, corrente, volume, rotação, porcentagem), modo especialista, identificações conforme a norma IEC 81346-2 (letras de classe) ou conforme a norma antiga, numeração automática considerando o projeto inteiro.

### 4.9 Unidades de exibição

**OBRIGATÓRIO**: um diálogo de unidades define, por grandeza, a unidade usada na exibição de valores, nos instrumentos e nos diálogos. Valores internos e arquivos são sempre gravados na unidade do modelo (ver Anexo A, coluna "Unidade (tela / modelo)"). Unidades mínimas a oferecer:

| Grandeza | Unidades |
|---|---|
| Pressão | bar, kPa, MPa, Pa, psi, hPa |
| Vazão pneumática | l/min (condição normal), m³/h, g/s, kg/s, scfm |
| Vazão hidráulica | l/min, m³/s, cm³/s, gpm |
| Força | N, kN, lbf |
| Massa | kg, g, lb |
| Velocidade | m/s, mm/s, in/s |
| Aceleração | m/s², mm/s² |
| Volume | l, cm³, m³, in³ |
| Rotação | 1/min, 1/s, rad/s |
| Tensão, corrente | V, mV, kV; A, mA |
| Comprimento | mm, cm, m, in |
| Temperatura | °C, K, °F |

---

## 5. Edição de esquemas

### 5.1 Inserir, mover e copiar

**OBRIGATÓRIO**:

- Inserir: arrastar da biblioteca, usar Localizar símbolo, colar da área de transferência ou arrastar objetos de outra janela.
- Arrastar objetos **para outra janela copia**; arrastar **dentro da mesma janela move**; com **Shift** pressionado, o arrasto dentro da mesma janela copia.
- Colar: os objetos colados ficam presos ao cursor até um clique (opção), ou aparecem deslocados em relação ao original.
- Ao copiar, cada componente recebe nova identificação automática ("?" seguido de número).
- Seleção: clique, Ctrl+clique para alternar, retângulo de seleção arrastando em área livre, Selecionar tudo. Esc cancela a seleção.
- Teclas de seta movem a seleção um passo da grade (RECOMENDADO).

### 5.2 Ligar conectores

**OBRIGATÓRIO**:

1. Posicionar o mouse sobre um conector (círculo pequeno na ponta de uma linha de conexão do símbolo). O cursor vira mira.
2. Pressionar o botão esquerdo e arrastar até outro conector. Sobre um conector livre o cursor indica destino válido; sobre um conector já ligado aparece o sinal de proibido.
3. Soltar sobre o conector de destino cria a linha.

Durante o arrasto o usuário pode **soltar o botão** e clicar em pontos intermediários para fixar vértices. A linha termina ao clicar num conector ou ao clicar duas vezes no mesmo ponto. Esc ou botão direito cancelam.

Regras do traçado:

- Linhas são ortogonais por padrão. O roteador cria segmentos horizontais e verticais evitando atravessar símbolos sempre que possível (RECOMENDADO: roteamento em L ou em Z, com desvio simples em volta da caixa do símbolo).
- Uma linha pode ser marcada como "ligação reta" (segmento único em qualquer ângulo).
- Uma linha liga exatamente dois conectores (componentes ou derivações).
- Só tipos compatíveis podem ser ligados quando a opção de tipos iguais estiver ativa.

### 5.3 Derivações em T

**OBRIGATÓRIO**:

- Não existe símbolo de T na biblioteca para o uso comum. Arrastar um conector **até um ponto de uma linha** (ou um segmento até um conector) cria uma derivação no ponto e a nova linha.
- Arrastar um **segmento sobre outro segmento** cria duas derivações e uma linha entre elas.
- Cada derivação aceita **no máximo 4 linhas**.
- Excluir uma derivação com 3 ou 4 linhas exclui todas essas linhas. Excluir uma derivação com 2 linhas apenas remove o ponto e une as duas linhas numa só.
- Representação da derivação: círculo cheio ou cruzamento simples (padrão escolhido na faixa e individualmente no diálogo). Em elétrica, a derivação pode ser marcada como "ponte" (as linhas ligadas viram pontes para relatórios de bornes) ou "junção" (afeta a busca do destino de bornes: primeiro em linha reta ou em ângulo reto, depois pelo ramo inclinado).
- O comando "Definir conector" coloca, com um clique, uma derivação numa linha existente ou um novo conector livre num ponto qualquer (útil para preparar ligações). Esc cancela.

### 5.4 Conexão automática

**RECOMENDADO** (Shift+A liga e desliga):

1. **Soltar um símbolo sobre uma linha existente**: se o símbolo tiver pelo menos dois conectores que caem exatamente sobre a linha (ou sobre linhas), a linha é cortada e ligada aos conectores, desde que as novas linhas não atravessem o símbolo. Exemplo típico: soltar uma válvula de fluxo no meio de uma linha.
2. **Alinhamento horizontal ou vertical**: ao soltar um símbolo cujos conectores livres estão alinhados na horizontal ou vertical com conectores livres de outros símbolos (ou derivações), as linhas retas são criadas automaticamente se não cruzarem símbolos. A direção permitida é configurável por tipo de conector nas opções.

### 5.5 Mover e editar linhas

**OBRIGATÓRIO**:

- Um segmento pode ser arrastado na direção perpendicular a ele; os segmentos vizinhos se ajustam para manter a linha contínua.
- Se o segmento movido está ligado diretamente a um conector, o programa insere os segmentos extras necessários para não deixar lacunas.
- Se o segmento está alinhado com outros segmentos através de derivações, eles se movem juntos com as derivações. Para mover só um segmento: selecionar com um clique, soltar e então clicar e arrastar de novo.
- Excluir uma linha: selecionar um segmento e pressionar Del, ou selecionar um conector com linha e pressionar Del (apaga a linha, não o conector).

**Propriedades de uma linha** (valem para o trecho até o próximo conector ou derivação): identificação, dados de catálogo e atributos do usuário (como componentes), camada, cor, estilo (contínuo para linhas de trabalho, tracejado para linhas de comando, ponto e traço etc.), espessura, terminação inicial e final (setas, pontos), ligação reta, e nas linhas elétricas as opções de ponte (ponte, ponte de encaixe com nível, ponte de fio). Nas linhas fluídicas, o modelo físico da linha (seção 14.9 e 15.10): ideal, tubo, mangueira ou linha longa, com diâmetro e comprimento.

### 5.6 Conectores

**OBRIGATÓRIO**:

- Duplo clique num conector abre o diálogo do conector: identificação (texto exibido junto ao conector se "Exibir" estiver marcado e a opção global de descrições de conectores permitir), terminação e orientação da terminação.
- **Terminações**: silenciador ou bujão (pneumática), bujão (hidráulica). Só disponíveis com o conector livre. Para ligar uma linha a um conector com terminação, primeiro remover a terminação.
- Um conector pode ser **excluído** com o comando específico (Del apaga só a linha).
- Mostrar descrições: nenhuma, só dos selecionados ou todas.
- Opção de exibir a designação interna do conector (por exemplo 1, 2, 3, 4, 5, 12, 14 nas válvulas; A, B, P, T nas hidráulicas; 13, 14, A1, A2 nos elementos elétricos).

### 5.7 Editores configuráveis

**Editor de válvula direcional** (OBRIGATÓRIO): disponível nos símbolos de "válvula configurável" de pneumática e hidráulica.

- Até **4 posições** de comutação. Para cada posição escolhe-se um corpo (desenho de vias e setas) numa lista de elementos prontos; posições não usadas ficam vazias.
- Para cada lado (esquerdo e direito), acionamentos por categoria, combináveis: manual (botão, alavanca, pedal, botão com trava, seletor), mecânico (rolete, rolete escamoteável, apalpador, mola), pneumático ou elétrico (piloto pneumático, solenoide, solenoide com piloto), hidráulico ou elétrico.
- Por lado: retorno por mola, pilotagem (servocomando), mola pneumática, alimentação externa do piloto (cria conector extra), escape do piloto (símbolo) e escape do piloto canalizado (cria conector extra).
- **Posição inicial**: qual posição a válvula assume em repouso. Deve ser coerente com as molas.
- **Sinal dominante**: indica qual lado vence quando os dois recebem sinais iguais.
- O símbolo é redesenhado na hora; o número de vias e conectores decorre dos corpos escolhidos.

**Editor de cilindro** (OBRIGATÓRIO): tipo (simples ou dupla ação), mola de retorno na câmara esquerda ou direita, êmbolo (com ou sem amortecimento de fim de curso, ajustável ou não, com ímã para sensores), haste (simples, passante, sem haste), posição do êmbolo no desenho em passos de 25 % (0 % recuado, 100 % avançado). O símbolo se redesenha.

### 5.8 Girar, escalar, espelhar, alinhar

**OBRIGATÓRIO**:

- Girar em passos de 90° pelos comandos. Com o **modo de rotação** ativo (tecla R), arrastar a borda do símbolo gira em passos de **15°** mostrando o ângulo e linhas auxiliares; com Shift a rotação é contínua.
- Com o **modo de escala** ativo (tecla S), arrastar uma borda ou um canto muda a escala em passos de **0,25**; com Shift, de forma contínua. Arrastar além do centro para o lado oposto **espelha** o símbolo. Os modos de rotação e de escala são mutuamente exclusivos.
- Espelhar na horizontal ou na vertical; no diálogo, uma escala negativa equivale a espelhamento.
- Com vários objetos selecionados, girar e espelhar atuam em cada objeto individualmente. Para usar um eixo comum, agrupar antes.
- A rotação do desenho **não afeta a física**. Para uma carga levantada, o ângulo de montagem é um parâmetro do componente.
- Alinhar objetos selecionados: esquerda, centro horizontal, direita, topo, centro vertical, base.
- Aba "Propriedades de desenho" de cada componente: posição, escala x e y, rotação, cor substituta e botão para restaurar (escala 1, rotação 0, sem cor substituta).

### 5.9 Grupos e objetos macro

**OBRIGATÓRIO**:

- **Grupo** (Ctrl+G): auxílio de desenho, aninhável. Cada elemento continua sendo um componente nas listas de peças. Duplo clique num elemento do grupo abre as propriedades daquele elemento.
- **Objeto macro** (Ctrl+M): transforma a seleção num novo componente com atributos próprios. O macro aparece nas listas de peças como componente único e os símbolos originais saem das listas e deixam de ter atributos editáveis.
- Desagrupar ou desfazer macro (Ctrl+U): remove só o nível mais externo; repetir para níveis aninhados.

### 5.10 Auxílios de desenho

**OBRIGATÓRIO**:

- **Grade** de pontos ou linhas, largura configurável (padrão sugerido: o módulo de desenho; ver 19.2). Conectores encaixam quando estão perto de uma linha da grade.
- **Linhas de alinhamento**: ao mover objetos, linhas tracejadas vermelhas aparecem quando conectores ficam alinhados com conectores de outros objetos, e o objeto encaixa nesse alinhamento.
- **Ctrl** pressionado durante o arrasto desliga temporariamente grade, alinhamento e encaixes.
- **Encaixes de objeto** para desenho de elementos gráficos (cada um liga e desliga): grade, conector, extremidade, ponto médio, centro, interseção. Opção de mostrar o raio de encaixe.
- **Réguas** na borda esquerda e superior.
- **Camadas**: 256 camadas, cada uma com número, descrição, cor, estilo de linha, espessura, "exibir" (se desligada, objetos invisíveis e não editáveis) e "editar" (se desligada, objetos visíveis mas não selecionáveis). Definidas nas opções globais e copiadas para cada projeto novo; podem ser herdadas ou sobrescritas por nó e por página. Camada padrão para objetos novos e opção de manter a camada original ao colar. O quadro de desenho fica na camada 0.
- **Saltos de linha**: cruzamentos de linhas sem ligação podem ser desenhados com um pequeno arco (opção global, por projeto e por página), para não confundir com derivações.
- **Filtro de seleção**: escolher tipos de objeto antes de selecionar (vale para clique, retângulo e Selecionar tudo) ou depois de selecionar (restringe a seleção feita; nunca acrescenta tipos que não estavam selecionados). Opção "somente camada ativa". Opção "proteger textos de conectores": impede mover só o texto de identificação; clicar no texto seleciona o símbolo inteiro.

### 5.11 Elementos gráficos

**OBRIGATÓRIO** (exceto hachura, RECOMENDADO): texto, imagem, linha, retângulo, círculo (com arco por ângulos inicial e final), elipse (idem), polilinha, linha de condução e interrupção ou potencial.

- Cada comando de desenho entra num modo especial que só desenha e volta ao modo normal depois de um elemento. Com Shift ao escolher o comando, o modo permanece até ser desligado.
- Atributos de traço (cor, estilo, espessura, início, fim) escolhidos na faixa valem para os próximos elementos e, mediante confirmação, para os selecionados.
- Linha: dois pontos, qualquer ângulo, não tem conectores.
- Retângulo: dois cantos opostos. Círculo: centro e raio. Elipse: centro e dois raios paralelos aos eixos. Polilinha: um clique por vértice, termina com dois cliques no mesmo ponto. No modo de edição de polilinha: arrastar vértices, clicar num segmento insere vértice, Ctrl+clique remove vértice.
- Preenchimento com cor e hachura (até dois padrões combinados, cada um com cor, estilo, espessura, ângulo e espaçamento; opção de girar e escalar a hachura com o objeto). Círculos e elipses: preencher setor ou segmento.
- Plano de fundo ou primeiro plano em relação aos símbolos.
- Imagem: arquivo incorporado ou vinculado (link externo). Imagens grandes deixam o redesenho lento.
- Texto: várias linhas; índice com `_{...}` e expoente com `^{...}` (exemplos: `R_{1}`, `x^{16}`, `H_{2}O`); alinhamento horizontal e vertical; fonte; cor; moldura; largura fixa ou automática; rotação e escala.

### 5.12 Identificação, atributos e ligações de texto

**OBRIGATÓRIO**:

- Diálogo de propriedades de componente com abas: **Propriedades gerais** (descrição, identificação com opção de exibir, mostrar nas listas de peças, camada), **Parâmetros** (parâmetros físicos da classe conforme o Anexo A, agrupados como em 19.5; ajuste durante a simulação em 8.5), **Dados de catálogo** (número de peça, tipo, fabricante), **Atributos do usuário** (pares nome e valor; editar com cliques; Del apaga linha; última linha vazia acrescenta), **Propriedades de desenho**, **Rótulos de conectores** (quando o componente tem conectores lógicos), **Configurar válvula** ou **Configurar cilindro** (quando configurável), **Variáveis OPC**, **Falhas** (seção 11).
- **Elementos principais e secundários**: o elemento principal guarda os dados do produto (por exemplo a bobina de um relé, o corpo de uma válvula); os secundários (contatos, bobinas separadas de válvulas) guardam só descrição e referência ao principal. No diálogo do secundário: descrição, componente principal (lista ou texto), "Procurar" (árvore de principais compatíveis), "Vincular" (mantém a ligação lógica mesmo se o principal for renomeado e adapta a identificação do secundário), "Localizar alvo".
- **Válvula e bobinas**: na aba de rótulos de conectores da válvula, para cada conector lógico (solenoide esquerdo e direito, por exemplo) escolhe-se a bobina; ao clicar no campo, o conector correspondente pisca na pré-visualização. Alternativa: no diálogo da bobina, escolher a válvula.
- **Ligação de atributos em textos**: com a opção "ligação de atributo", o conteúdo do texto é interpretado como referência a um atributo (de componente, página ou projeto) ou a um marcador predefinido; texto fixo vai entre aspas numa linha própria. Só objetos com identificação dada pelo usuário (não começando com "?") aparecem na árvore de atributos.
- **Marcadores predefinidos** (começam com `%`; lista mínima): `%PageNumber` (número da página; em relatórios de várias folhas, acrescenta o número da subfolha com hífen, por exemplo 42-01 na terceira folha vira 42-01-03), `%PageDescription`, `%PageFileName` (sem caminho), `%PageFullFilePath`, `%PageFileDateTime`, `%PageFileDate`, `%PageFileTime` (última alteração da página), `%ParentDescription` (descrição do nó pai), `%ProjectDescription`, `%ProjectFullFilePath`, `%TotalPages` (total de páginas do projeto). Valem em textos, tabelas e quadros.
- Textos automáticos ligados a atributos exibíveis (identificação, descrição, designação de conectores): diálogo próprio com alinhamento, escala, rotação, fonte, cor, moldura e "localizar alvo".
- **Edição múltipla**: com vários objetos selecionados, o diálogo mostra abas por tipo; campos com valores diferentes aparecem indeterminados e só mudam se o usuário alterar.
- **Atributos de página e de projeto**: tabela de atributos livres; os do projeto são herdados por todas as páginas (linha acinzentada com "herdar do projeto" marcado); desmarcando, a página sobrescreve o valor.

### 5.13 Cotas

**RECOMENDADO**: cotas horizontal, vertical, alinhada, angular e bandeira. Linear: dois pontos e um clique para o texto. Angular: centro, dois pontos e clique para o texto. Bandeira: dois pontos de uma linha inclinada e clique para o texto. Propriedades: camada, cota automática (o valor acompanha o comprimento) ou valor manual com unidade, mostrar unidade, casas decimais, fator de escala (para desenhos fora de 1:1), cor, estilo, espessura. Cotas podem ser movidas, giradas, espelhadas e escaladas.

### 5.14 Verificar desenho

**OBRIGATÓRIO** (F6). Mensagens possíveis, cada uma pode ser desligada nas opções:

1. Identificações duplicadas.
2. Rótulos de referência cruzada duplicados.
3. Alvos de ligação não resolvidos.
4. Objetos sobrepostos.
5. Linhas sobrepostas.
6. Linhas passando por conectores.
7. Conectores pneumáticos abertos.
8. Conectores hidráulicos abertos.
9. Conectores elétricos abertos.
10. Conectores digitais abertos.
11. Objetos fora da área de desenho.
12. Referências cíclicas entre objetos.
13. Ligações incompatíveis.
14. Referências ambíguas a réguas de bornes.
15. Bornes não atribuídos (aumentar o número de bornes da régua).
16. Fios não atribuídos (aumentar o número de fios do cabo).
17. Referências de borne duplicadas.
18. Traduções ausentes.
19. Números traduzidos detectados.
20. Duas saídas digitais ligadas entre si.
21. Laço digital detectado.
22. Erros de ligação no GRAFCET.
23. Erros de sintaxe em expressões do GRAFCET.
24. Conjunto de parâmetros inválido.
25. Parâmetros inválidos foram corrigidos.

Depois de fechar a lista, os objetos envolvidos ficam selecionados. A mesma verificação (com os avisos relevantes para a física) roda antes de iniciar a simulação, com opção de continuar ou cancelar.

### 5.15 Desfazer e refazer

**OBRIGATÓRIO**: pilha ilimitada (ou ao menos 100 níveis) por página, ou comum ao projeto quando a opção estiver ativa. Toda operação de edição, inclusive mudanças de parâmetros por diálogo, é desfazível. Ajustes feitos durante a simulação (controles deslizantes, chaves) não entram na pilha.

---

## 6. Documentação técnica e funções de CAD elétrico

Esta seção é **RECOMENDADA** como um todo (o núcleo didático funciona sem ela), com exceção do quadro de desenho e da impressão, que são **OBRIGATÓRIOS**.

### 6.1 Propriedades de página e de projeto

Abas comuns (a página pode herdar do nó pai):

- **Propriedades**: nome do arquivo (somente leitura), descrição (aparece no título da janela e na árvore), número da página (texto livre, usado por `%PageNumber`).
- **Quadro de desenho**: herdar do projeto; escolher arquivo de quadro; recarregar arquivo; editar no editor de quadros; remover quadro local (os atributos do quadro continuam como atributos da página ou do projeto); recarregar atributos do quadro.
- **Tamanho do desenho**: formato (A4, A3, A2, A1, A0, carta etc.) e orientação; dimensões livres.
- **Divisões de página** (só páginas): linhas e colunas com rótulos.
- **Módulo de desenho**: tamanho do módulo M das normas de símbolos (padrão 1,5 mm na página exemplo). Mudar M reescala os símbolos existentes, não o quadro.
- **Atributos**.
- **Criptografia**: AES-128 com senha; páginas de um projeto só podem ser cifradas cifrando o projeto inteiro.
- **Representação de referências cruzadas** (herdar, copiar das opções globais, exemplo).
- **Representação** (saltos de linha).
- **Camadas de desenho**.
- **Formatos de designação**.
- **Variáveis OPC** (lista das ligações de cliente OPC UA de todos os componentes do nó; botão para acrescentar).
- **Propriedades de simulação**, **GRAFCET**, **Ambiente** e **Fluido** (herdar das opções globais ou valores próprios da página). Ver 19.2.

### 6.2 Quadro de desenho e editor de quadros

- Um quadro é escolhido no projeto e herdado pelas páginas; páginas ou nós podem usar outro (por exemplo, para listas).
- Editor em etapas, como assistente (anterior, próximo, ou clique direto na aba):
  1. **Tamanho**: designação, formato da lista ou dimensões livres, orientação.
  2. **Bordas**: linha externa e interna (espessura, tipo, cor, ligada ou não), margem externa (até a borda do papel) e interna (entre as duas linhas), marcas adicionais (centro, dobra).
  3. **Divisões**: rótulos de linhas e de colunas, por quantidade fixa (divide igualmente) ou por largura fixa (a partir do centro do quadro interno; a última pode ficar menor), numeração ou letras maiúsculas ou minúsculas, primeiro item, sentido.
  4. **Carimbo** (legenda): tabela editável como planilha (selecionar células, mesclar, dividir, ajustar larguras e alturas, texto fixo, formatação, imagens como logotipo, linhas de grade).
  5. **Atributos e variáveis do carimbo**: arrastar marcadores de atributo (nome exibido e valor padrão) e variáveis predefinidas para as células.
  6. **Posição do carimbo** no quadro.
- Elementos fixos adicionais (marca d'água, aviso de direitos) entram usando uma página de projeto como quadro: qualquer página pode servir de quadro para outro projeto; um texto com ligação de atributo nessa página vira novo atributo de quadro.

### 6.3 Divisões de página

Linhas e colunas lógicas da página, rotuladas com números ou letras, mostradas nas bordas da janela (Shift+D). Servem de coordenadas para referências cruzadas e para os caminhos de corrente nas imagens de contatos. Ajuste com o mouse (só no modo especialista): arrastar uma coluna inteira, arrastar a margem externa (redimensiona proporcionalmente) ou uma divisão interna (só as vizinhas mudam).

### 6.4 Referências cruzadas e interrupções

- **Pares**: dois símbolos de referência com o mesmo rótulo apontam um para o outro (linha interrompida que continua em outra página).
- **Unidirecionais**: uma referência aponta para qualquer objeto do projeto (várias podem apontar para o mesmo alvo).
- Criar a partir de símbolos selecionados (vira grupo com dois textos: o rótulo e o texto do alvo).
- Diálogo: camada, texto, rótulo, opção de ligação a objeto, texto do alvo (posição formatada conforme 4.8: por padrão "/número da página.coluna"), exibir texto do alvo, saltar para o alvo (abre a janela e anima o símbolo alvo), fonte, cor, alinhamento.
- Gerenciar referências do projeto: lista de rótulos, página onde estão, salto.
- **Interrupção ou potencial**: ponta de linha que continua em outro lugar; tipos pneumático, hidráulico, elétrico, digital, GRAFCET; identificação; alvo (par) escolhido em lista ou árvore, com filtro "somente livres"; mostrar posição do par; símbolo de representação; inserção em série (modo múltiplo, Esc encerra). Em linhas elétricas, a interrupção é um **potencial** (ver 6.6). Na simulação, interrupções e potenciais pareados ou de mesmo nome são o mesmo nó.

### 6.5 Linhas de condução

Comando que desenha uma linha só horizontal ou vertical com conectores nas duas pontas (tipos pneumático, hidráulico, elétrico, digital, GRAFCET). Opções: desenhar várias em sequência, número de linhas paralelas e distância entre elas, aparência do ponto inicial e final (interrupção com ou sem identificação; o ponto final mostra uma referência ao texto do ponto inicial para garantir a mesma identificação). Dois cliques ou clique e arrasto definem as pontas.

### 6.6 Funções elétricas

- **Potenciais**: linhas de potencial horizontais e verticais (L1, L2, L3, N, PE, +24 V, 0 V) com interrupções nas pontas. Ao renomear um potencial, o programa oferece renomear todos os potenciais ligados a ele (sim, não; configurável para sempre ou nunca). Rótulos de predecessor e sucessor em outras páginas.
- **Cabos e chicotes**: símbolo de cabo desenhado com dois cliques sobre as linhas. Todas as linhas sob o símbolo pertencem ao cabo ou ao chicote. Chicote (identificação padrão W) é só gráfico e não aparece em relatórios de cabos. Cabo aponta para um objeto cabo do projeto (nome, número de fios, dados de produto); vários símbolos podem apontar para o mesmo cabo (cabo que atravessa páginas). Atribuição dos fios às linhas na aba de fios. Gerenciar cabos do projeto (listar, renomear, criar, propriedades). Mapa de cabos e lista de cabos são relatórios.
- **Bornes e réguas de bornes**: inserir borne com um clique numa linha elétrica livre; diálogo: descrição (designação), exibir, camada, régua de bornes, posição na régua, nível (para bornes de vários níveis), exibir nível, direção interna ou externa (seta apontando para o armário), mostrar direção. Modo de vários bornes: escolhe régua (ou cria), numeração manual com número inicial ou automática (próximo livre), direção, e cada clique numa linha insere o próximo borne até Esc. Réguas não são objetos visíveis: são gerenciadas pelos bornes ou pelo comando de gerenciar réguas. Diálogo da régua: lista de bornes com alvo externo e alvo interno (preenchidos automaticamente quando a fiação é inequívoca; senão, lista dos alcançáveis; derivações do tipo junção orientam a busca) e botão para localizar o borne.
- **Pontes entre bornes**: uma linha elétrica pode ser marcada como ponte, ponte de encaixe (com nível) ou ponte de fio; a busca atravessa no máximo uma derivação. O diagrama de bornes mostra as pontes.
- **Imagem de contatos**: abaixo de bobinas de relé e similares, lista os contatos da bobina e em quais caminhos de corrente (colunas) eles estão; liga e desliga com Shift+I; pode ser movida e alinhada; diálogo com lista de contatos, salto para cada contato e opções de impressão.
- **Numeração de caminhos de corrente** (tecla N).
- **Ligação mecânica entre contatos**: comando que liga contatos selecionados por uma linha tracejada (acionamento comum) e comando que desfaz.

### 6.7 Tabelas

Tabela inserida com um clique. Edição como planilha: digitar substitui o conteúdo da célula; F2 edita sem apagar; células podem conter texto fixo, ligação de atributo, marcador predefinido, texto da tabela de tradução (exibido no idioma da página) ou imagem (ajustada à célula; incorporada ou vinculada conforme a opção). Barra de formatação (fonte, cor, alinhamento, bordas, mesclar). Larguras e alturas ajustadas com o mouse nas bordas das células.

### 6.8 Relatórios

Relatório é sempre uma **lista tabular de objetos gerada dinamicamente**: muda sozinha quando o projeto muda.

- Inserir: comando Relatório e clique na página; escolher o modelo numa árvore (relatórios padrão: listas de peças por item e acumulada, sumário, listas de conectores, diagramas de bornes, mapas e listas de cabos, listas de tubos, listas de fiação) com pré-visualização do projeto atual; diálogo de propriedades antes de inserir.
- **Seleção de objetos**: esta página, todas as páginas do projeto ou páginas escolhidas. Classes de objeto (componentes principais, conectores, linhas, bornes, réguas, cabos, fios) com hierarquia: uma classe pode ter subclasses (por exemplo componentes e seus conectores), exibidas como linhas próprias ou como colunas. Filtros por classe: lista de critérios numerados, cada um com propriedade (atributos realmente usados no projeto), operador 1 e valor 1, operador 2 e valor 2 opcionais (ligados por E, para faixas), método de comparação (texto, natural, numérico), marca de "filtro rápido" (o critério aparece no diálogo de propriedades do relatório para troca rápida do valor), travar operadores no filtro rápido e nome de exibição. Operadores: `=` igual, `<>` diferente, `{}` vazio, `!{}` não vazio, `[*]` contém, `[!*]` não contém, `>`, `>=`, `<`, `<=`. Lógica entre critérios: todos (E), algum (OU) ou expressão do usuário com os números dos critérios, E, OU e parênteses (por exemplo `1 AND (2 OR 3)`), validada durante a digitação.
- **Seleção de colunas**: colunas escolhidas com número, título e conteúdo. O conteúdo é um ou mais marcadores de propriedade (número da peça, atributo do usuário, atributo de catálogo, identificação, descrição, página, posição etc.), com texto fixo entre aspas e separadores simples sem aspas; propriedade ausente vira texto vazio. Lista de colunas disponíveis tirada das propriedades usadas no projeto, com sufixo indicando atributos do usuário.
- **Ordenação**: vários critérios, cada um com coluna, ordem crescente ou decrescente e modo natural (A1 < A2 < A11), alfabético (A1 < A11 < A2) ou numérico.
- **Agrupamento**: opção que acrescenta uma coluna de função: agrupar, lista (valores separados por vírgula), soma, mínimo, máximo, contagem. A lista de peças acumulada é um relatório agrupado.
- **Aparência**: tamanho da fonte em %, espaçamento extra entre linhas e entre colunas em %, linhas por folha (divide em várias folhas repetindo o cabeçalho), âncora de posição, camada.
- **Edição no relatório**: modo de edição pelo menu de contexto; campos não editáveis em cinza; identificação, descrição e atributos do usuário editáveis diretamente e gravados no componente (a ordenação pode mudar).
- **Exportar** para texto com separador: cabeçalho opcional, aspas opcionais, separador, codificação de caracteres.
- Salvar relatório como novo modelo.

### 6.9 Diagrama funcional (diagrama trajeto-passo)

Componente de biblioteca editado num editor próprio:

- Estrutura: caixas de texto em colunas à esquerda (tabela) e área de diagrama à direita com grade (linhas = estados de cada componente, colunas = passos ou intervalos de tempo).
- Modos: edição (mover objetos, redimensionar caixas; texto encolhe se a caixa ficar pequena), desenho de curva (cada clique cria um vértice na grade; vértices são ligados automaticamente; arrastar move; Del apaga; dois pontos na mesma coluna podem ser trocados; pico dentro de um passo), caixas de texto livres, elementos de sinal (alinhados à grade; Alt posiciona livre; duplo clique no botão do modo insere vários), linhas de sinal (livres, a partir de elementos de sinal, entre vértices) e ligações de sinal, modo de formatação (copia formatação de uma caixa para outras; Esc sai; opção de usar como padrão).
- Diálogos: propriedades do diagrama (número e largura das colunas de texto, número e largura das colunas do diagrama, cor da grade, altura das linhas), caixa de texto (pode virar tabela), colunas, elemento de sinal, linha de sinal, ligação de sinal, formato.
- Linhas: acrescentar, inserir, copiar, mover, excluir. Rolagem e zoom próprios.

### 6.10 Impressão

**OBRIGATÓRIO**: impressora e propriedades; imprimir em arquivo; seleção de páginas do projeto; cópias e agrupamento; **escala** (se a área impressa exceder o papel, divide em várias folhas, mostrando as divisões na pré-visualização); margens adicionais; pré-visualização com escolha da folha. Margens padrão lembradas nas opções.

### 6.11 Importação e exportação

- **Importar DXF** (RECOMENDADO): tamanho do papel de destino (pré-visualização no mesmo tamanho), incluir objetos do espaço do papel, do espaço do modelo, objetos ocultos, fator de escala, ajustar ao papel.
- **Exportar página** (OBRIGATÓRIO ao menos PNG, SVG e PDF): BMP, JPG, GIF, WMF, PNG, DXF, PDF, SVG, TIF. Opções conforme o formato: resolução, profundidade de cor, fundo transparente, imprimir a grade, codificar caracteres especiais (DXF), exportar ligações de referência cruzada como links (DXF e PDF), cor substituta para ligações clicadas. Exportação de imagem grande pode ser cancelada.
- **Lista de peças** em texto com separador (6.8).

---

## 7. Personalização, perfis, modelos e material didático

### 7.1 Modo de configuração

**RECOMENDADO**. Ativado em Gerenciar > Perfil > Modo de configuração. Nesse modo aparece a opção "Personalizar" em vários lugares:

- **Biblioteca**: cada grupo e cada componente ganha uma caixa que alterna a visibilidade (marca verde visível, cruz vermelha oculto). A estrutura da biblioteca padrão pode ser alterada como uma biblioteca do usuário (mover, criar pastas, acrescentar símbolos).
- **Diálogo de propriedades de componente**: botão "Personalizar" abre a lista de parâmetros e abas do componente para ligar ou desligar (coluna da esquerda, só aquele tipo de componente) e configurações gerais que valem para todos os diálogos de componente (coluna da direita).
- **Propriedades de página e projeto**: ligar e desligar abas.
- **Diálogo de opções**: ligar e desligar cada opção. Opções ocultas continuam valendo.
- **Circuitos de exercício**: ocultar circuitos ou pastas inteiras (menu de contexto da pasta).
- A opção "mostrar todas as configurações" exibe temporariamente o que foi ocultado (se o perfil permitir).

### 7.2 Perfis do usuário

**RECOMENDADO**:

- Um perfil guarda: faixa de opções e atalhos, biblioteca visível, parâmetros visíveis nos diálogos, abas visíveis, opções e sua visibilidade, circuitos de exercício visíveis.
- Seleção na barra de acesso rápido e em Gerenciar. Ao trocar de perfil o programa recarrega a interface.
- Criar: diálogo com nome do arquivo, título único, categorias salvas no perfil e, para cada categoria, se o usuário pode usar "mostrar todas as configurações"; senha opcional para sair do perfil ou editá-lo; impedir troca de perfil.
- Arquivo de perfil próprio (extensão sugerida diferente da do programa de referência). Abrir um perfil de mídia externa copia o arquivo para a pasta pessoal.
- **Inicialização automática**: uma subpasta "autostart" na pasta de perfis (que pode estar na rede): com um perfil, ele carrega ao iniciar; com vários, aparece uma escolha. Se o perfil exige senha para sair, só redefinir todas as configurações permite trocar.
- Perfis prontos sugeridos: Especialista (tudo), Padrão, Fundamentos de pneumática (cerca de 30 componentes de um conjunto didático básico, sem elétrica, comandos concentrados na página Início), Fundamentos de hidráulica, Fundamentos de corrente contínua, Mecatrônica básica (só componentes marcados para esse perfil no Anexo A).

### 7.3 Modelos

Gerenciador de modelos por tipo (projetos, páginas, quadros, relatórios, tabelas): cada modelo é um arquivo, possivelmente em pastas locais, mídias ou rede; o gerenciador mantém uma árvore de pastas configurável (criar, renomear, mover, apontar para pastas do disco) para acesso rápido.

### 7.4 Material didático

**OPCIONAL** (conteúdo próprio deve ser produzido; nada do programa de referência pode ser reaproveitado):

- **Descrição do componente**: página com texto, símbolo, ilustração em corte e, quando existir, animação do funcionamento; abre pelo menu de contexto ou pela faixa; também a partir de símbolos na biblioteca.
- **Explicações didáticas** (balões) ligáveis.
- **Material por tecnologia**: árvore com tutoriais, biblioteca de componentes com descrição e material didático (ilustrações, animações, filmes); abre no navegador embutido.
- **Apresentações**: sequências de itens didáticos (descrições, ilustrações, filmes, circuitos) montadas pelo professor e salvas em arquivo; reprodução com início, anterior e próximo. Apresentação estendida em formato de slides de um aplicativo de escritório.
- **Circuitos de exercício**: centenas de circuitos de exemplo organizados por pacote de treinamento, com pré-visualização em miniatura, filtráveis pelo perfil.

### 7.5 Ajuda

Ajuda em HTML (F1 contextual: abre o tópico do diálogo ou do componente ativo), vídeos tutoriais, histórico de versões, procura de atualizações, informações da versão.

### 7.6 Licenças e mensagens em sala de aula

**OPCIONAL** e dependente do modelo comercial: licença local ou de rede, tecnologias ativas ocupando licenças, gerenciador de licenças para o professor com lista de usuários conectados. O gerenciador permite conversar com os alunos (janela de conversa com histórico e campo de mensagem, envio de arquivos) e o aluno pode iniciar conversa e enviar a página atual ao professor, se o professor estiver visível. Na reescrita, recomenda-se deixar este bloco para uma fase posterior.

---

## 8. Operação da simulação

### 8.1 Estados e comandos

**OBRIGATÓRIO**. Cada página avulsa, ou cada projeto inteiro, está num destes estados: **Edição**, **Simulação em execução**, **Simulação pausada**.

| Estado atual | Comando | Efeito |
|---|---|---|
| Edição | Iniciar (F9) | Verifica o desenho (avisos com opção de cancelar), constrói o modelo físico, calcula o estado inicial e passa a Execução. |
| Edição | Pausar (F8) | Constrói o modelo e entra em modo de simulação **sem avançar o tempo**. Serve para acionar componentes antes da partida (por exemplo, dois botões de um comando bimanual). |
| Edição | Passo único | Constrói o modelo, avança um passo curto e fica Pausada. |
| Execução | Pausar | Congela o tempo simulado; animação e valores ficam visíveis. |
| Pausada | Iniciar | Retoma do ponto em que parou. |
| Execução ou Pausada | Parar (F5) | Encerra e volta à Edição (ver 8.6). |
| Execução ou Pausada | Redefinir | Volta ao estado inicial e **recomeça imediatamente** em Execução. |
| Execução ou Pausada | Passo único | Executa um intervalo curto de tempo simulado (entre 0,01 s e 0,1 s no programa de referência) e pausa. Pode ser acionado durante a execução para "congelar" um momento importante. |
| Execução ou Pausada | Simular até mudança de estado | Executa até ocorrer uma mudança de estado e pausa. Mudanças de estado: êmbolo de cilindro chega a um batente; válvula comuta ou é acionada; relé comuta; chave é acionada. |
| Execução ou Pausada | Retroceder | Comando presente no programa de referência; a análise mostra que ele para e reinicia a simulação. **Modelo proposto**: voltar ao estado inicial e ficar Pausada (diferente de Redefinir, que continua executando). |
| Execução ou Pausada | Avançar | Presente no programa de referência, semântica não confirmada. **Modelo proposto**: execução acelerada, sem sincronismo com o relógio, até o usuário pausar ou até uma mudança de estado. |

Regras:

- Componentes só podem ser acionados com a simulação em execução ou pausada. Acionamentos durante a pausa valem quando o tempo voltar a correr (ou no passo único).
- Uma página que pertence a um projeto é simulada **junto com todas as páginas do projeto**: ao iniciar, todas as páginas do projeto entram em modo de simulação e nenhuma pode ser editada até parar. Páginas fora do projeto são independentes: é possível simular uma e editar outra ao mesmo tempo.
- Duas simulações independentes (duas páginas avulsas ou dois projetos) podem rodar ao mesmo tempo, cada uma com seu laço (8.4).
- Durante a construção do modelo (pode levar alguns segundos em circuitos grandes) mostrar indicação de progresso; RECOMENDADO permitir cancelar.

### 8.2 Construção do modelo

Ao iniciar, a aplicação:

1. Reúne as páginas a simular (a página avulsa, ou todas as páginas do projeto).
2. Roda a verificação do desenho (5.14) e mostra os avisos relevantes para a física: conectores abertos, rótulos sem par, ligações incompatíveis, saídas digitais ligadas entre si, laço digital, erros de GRAFCET, parâmetros inválidos. Erros de sintaxe do GRAFCET impedem a partida no modo de observação ou controle. Os demais avisos permitem continuar.
3. Monta os **nós** a partir de linhas, derivações, interrupções e potenciais de mesmo nome (inclusive entre páginas).
4. Coloca terminadores nos conectores livres (3.4) e resistências nas linhas não ideais (14.9 e 15.10).
5. Resolve os rótulos (3.5 e seção 10) em acoplamentos lógicos ou físicos.
6. Converte os parâmetros de cada componente da unidade de tela para SI. Parâmetros fora da faixa mínima e máxima são corrigidos para o limite com aviso ("parâmetros inválidos foram corrigidos"), a menos que a opção de ignorar a faixa esteja ativa.
7. Para máquinas elétricas, espera o fim da estimativa dos parâmetros internos (16.9). Se a estimativa falhou, o símbolo fica marcado e a simulação não inicia.
8. Gera o sistema de equações e calcula o **estado inicial consistente** (18.3).
9. Prepara a lista de saídas observadas (animação, valores exibidos, instrumentos, diagramas de estado, osciloscópios, variáveis OPC e GRAFCET).

### 8.3 Tempo real e câmera lenta

**OBRIGATÓRIO**:

- O tempo simulado acompanha o relógio de parede: `t_sim = t_real / f`, em que `f` é o **fator de câmera lenta** (padrão 1; o campo mostra "1:" e o valor de `f`). Com `f = 10`, um segundo simulado leva dez segundos.
- A animação é **proporcional ao tempo real**: se um cilindro real anda duas vezes mais rápido que outro, a animação mostra a mesma proporção.
- Se o cálculo não acompanha, a simulação fica mais lenta que o alvo. A barra de status mostra a **porcentagem do tempo real atingida**: `100 · f · Δt_sim / Δt_real`, média móvel de cerca de 1 s.
- Opção **sincronizar com a tela** (padrão ligado no arquivo de exemplo). Modelo proposto: ligada, o laço trava o avanço do tempo simulado ao relógio e entrega um quadro por intervalo de tela; desligada, o integrador avança sem esperar o relógio sempre que estiver atrasado e a tela mostra o estado mais recente (o resultado numérico é o mesmo, muda só o ritmo).
- **Intervalo de saída**: 1 ms de tempo simulado (padrão), com passo de integração automático. Todos os valores observados são gravados nesse intervalo para os diagramas e o arquivo de registro.

### 8.4 Laço de simulação proposto

```
thread_simulacao:
  t_alvo = 0
  repetir enquanto estado != Parado:
    processar fila de comandos (acionamentos, deslizantes, entradas externas, pausa, passo)
    se Pausado e sem passo pendente: esperar comando; continuar
    t_alvo = t_inicio_sim + (relogio() - t_inicio_real) / f   (ou t + passo, no modo passo único)
    enquanto t < t_alvo:
      avançar integrador até min(t_alvo, próximo instante de saída)
      tratar eventos (cruzamentos de zero, temporizadores, GRAFCET, lógica digital) com iteração até ponto fixo
      a cada instante de saída: gravar amostra no buffer circular
      se "até mudança de estado" e ocorreu evento de estado: pausar
    publicar instantâneo para a interface (valores, estados discretos)
thread_interface (25 a 60 Hz):
  ler instantâneo mais recente; animar símbolos, linhas, valores, instrumentos, diagramas
```

A interface nunca chama o integrador diretamente; toda alteração vai para a fila de comandos, aplicada no início do próximo passo como evento.

### 8.5 Interação com componentes durante a simulação

**OBRIGATÓRIO**:

| Ação | Efeito |
|---|---|
| Clique em botão pulsador ou válvula manual com retorno por mola | Acionado enquanto o botão do mouse estiver pressionado. |
| Clique em chave com retenção ou válvula manual com trava | Alterna entre acionado e solto. |
| Shift+clique em componente com retorno | Fica acionado de forma permanente; um clique simples solta. |
| Ctrl+clique em vários componentes com retorno | Cada um fica acionado até a tecla Ctrl ser solta; ao soltar Ctrl, todos voltam juntos. |
| Clique em componente ajustável (regulador de pressão, válvula de fluxo, bomba, potenciômetro, fonte ajustável) | Abre uma pequena janela flutuante com controles deslizantes, sem botão OK. A mudança vale na hora. Alguns deslizantes permitem escolher a faixa; também é possível digitar o valor. A janela some ao clicar em outro componente ou em área livre. |
| Clique em seletor de várias posições | Avança para a próxima posição (RECOMENDADO: menu com as posições). |
| Clique no osciloscópio | Abre o painel do osciloscópio (9.4). |
| Clique em instrumento virtual | Abre as propriedades; as pontas podem ser arrastadas diretamente. |
| Duplo clique em diagrama de estados | Propriedades do diagrama. |

Parâmetros ajustáveis em simulação são os marcados "controle deslizante em simulação" ou "parâmetro de simulação" sem "só edição" no Anexo A. Tentar alterar uma variável calculada (posição, velocidade, pressão) por GRAFCET, OPC ou controle de jogo gera aviso e é ignorado.

**Controle de jogo** (RECOMENDADO): cada parâmetro ajustável pode ser ligado a um eixo de um controle de jogo (DirectInput ou XInput no programa de referência; na reescrita, a API de controles da plataforma). O diálogo de atribuição tem: variável predefinida (identificação + "." + nome do parâmetro), apelido do usuário (único no projeto, aviso se repetido), eixo (clicar no campo e mexer o eixo desejado), zona morta e faixa (reta editável que relaciona posição do eixo e valor do parâmetro, útil porque as alavancas voltam ao zero). RECOMENDADO também ligar botões do controle a chaves e botões do circuito.

### 8.6 Parar e voltar à edição

**OBRIGATÓRIO**. Ao parar:

- Componentes **não ajustáveis** voltam ao estado normal: chaves e botões na posição inicial, válvulas na posição de repouso, êmbolos na posição inicial definida no parâmetro, contadores e temporizadores zerados, valores calculados apagados.
- Componentes **de ajuste** (válvulas de fluxo, reguladores de pressão, potenciômetros, fontes ajustáveis) **mantêm o valor deixado pelo usuário** durante a simulação: o valor é gravado de volta no parâmetro do componente (e marca o documento como alterado).
- Instrumentos virtuais e diagramas de estado ficam na página; o diagrama mantém os dados até a próxima partida.

### 8.7 Retorno visual

**Cores das linhas** (OBRIGATÓRIO; cores configuráveis nas opções):

| Domínio | Estados |
|---|---|
| Pneumática | sem pressão; com pressão; com vácuo (pressão relativa negativa) |
| Hidráulica | sem pressão; com pressão; na pressão de vapor (cavitação) |
| Elétrica | sem corrente; com corrente. Opção: colorir pelo potencial (por exemplo, potencial positivo em vermelho, zero em azul) |
| Digital | nível baixo; nível alto |

Modelo proposto para os limiares (o programa de referência não documenta): pneumática com pressão quando `p_rel > 0,05 bar`, vácuo quando `p_rel < -0,05 bar`; hidráulica com pressão quando `p_rel > 0,5 bar`, vapor quando a pressão absoluta está a menos de 1 kPa da pressão de vapor; elétrica com corrente quando `|i| > 1 mA`; RECOMENDADO oferecer gradiente de cor proporcional à pressão como opção.

**Animação de fluxo** (RECOMENDADO, opções independentes): seta no meio de cada segmento indicando o sentido do fluxo; animação tipo "esteira" (traços que andam ao longo da linha). Modelo proposto: velocidade visual dos traços proporcional a `log(1 + |q|/q_ref)`, parada abaixo de 0,1 % da vazão de referência do domínio.

**Animação de símbolos** (OBRIGATÓRIO): cada símbolo tem camadas gráficas que se deslocam, escalam ou trocam de visibilidade conforme variáveis do modelo (19.4): carretel de válvula desliza para a posição atual, êmbolo e haste se movem com a posição, contatos comutam, lâmpada acende com brilho proporcional à potência, motor gira, ponteiro de manômetro gira, LED acende, display de 7 segmentos mostra o dígito, nível do tanque sobe e desce.

**Valores de grandezas** (OBRIGATÓRIO): diálogo com uma linha por grandeza (velocidade, aceleração, força, pressão, vazão, abertura, rotação, tensão, corrente, e estado digital), cada uma com modo **nenhum**, **individual** (só nos conectores escolhidos pelo usuário no diálogo do conector) ou **todos**; unidade; mostrar unidade; casas decimais. Cada grandeza tem uma tecla de atalho para alternar os três modos sem abrir o diálogo (por exemplo F para força, p para pressão, q para vazão, v para velocidade, U para tensão, I para corrente). Regras de exibição:

- Fluxos (vazão, corrente) com sinal: positivo entrando no componente, negativo saindo.
- Valores muito pequenos aparecem como "> 0" ou "< 0".
- Pressões em relativo.
- Valores aparecem junto aos conectores (pressão, vazão, tensão, corrente) ou junto ao componente (posição, velocidade, força, rotação).

**Mostradores embutidos nos símbolos** (OBRIGATÓRIO): algumas classes definem campos de valor fixos no símbolo, visíveis só em simulação ou também em edição, com posição relativa, alinhamento, tamanho de fonte, casas decimais ou formato de tempo, valor absoluto ou com sinal, sufixo, fundo sólido e se aparecem na impressão. Exemplos: tempo restante de relés temporizados e válvulas temporizadoras, pressão em manômetros, rotação em motores, volume em tanques e acumuladores, diferença de pressão, número de bornes, tempo de funcionamento.

**Setas de referência** (RECOMENDADO): em instrumentos elétricos, seta do potencial maior para o menor (sentido técnico da corrente). Valor negativo significa sentido contrário à seta.

**Sons** (RECOMENDADO): eventos de componentes tocam sons curtos: chave ou contato comutando, relé, válvula comutando, cilindro batendo no fim de curso, campainha. Cada categoria liga e desliga nas opções e pode ter arquivo próprio. O Anexo A lista, por classe, a variável que dispara o som. Os arquivos de som devem ser produzidos do zero.

### 8.8 Avisos durante a simulação

- Variável calculada não pode ser escrita (GRAFCET, OPC, controle).
- Módulo de E/S não encontrado na partida (a simulação pode seguir sem ele).
- Falha de monitoramento do GRAFCET (12.8), com pausa e som opcionais.
- Falha numérica (modelo proposto): se o integrador não converge mesmo com o passo mínimo, pausar e mostrar a mensagem com os componentes envolvidos no bloco que falhou.

---

## 9. Instrumentos, diagramas de estado e osciloscópio

### 9.1 Instrumentos como componentes

Voltímetro, amperímetro, ohmímetro, wattímetros, medidor de energia, manômetro, vacuômetro, medidor de vazão, tacômetro, osciloscópio e sensores são **componentes**: têm modelo físico e influenciam o circuito (o amperímetro tem resistência interna, o voltímetro uma resistência de entrada finita). Não podem ser movidos durante a simulação. Seus parâmetros e saídas estão no Anexo A.

### 9.2 Instrumentos virtuais

**OBRIGATÓRIO**:

- Inseridos pela página Simulação: instrumento universal ou já configurado para tensão, corrente, pressão ou vazão. Podem ser inseridos e movidos **em edição e em simulação**.
- Não têm modelo físico: leem os valores já calculados e **não alteram** o circuito.
- Inserção: clicar num ponto livre para posicionar o mostrador; o programa entra no modo de colocar a ponta de medição; sobre um conector ou linha válidos o cursor vira mira; soltar a ponta sobre uma linha a prende ao conector mais próximo; para grandezas de diferença (tensão, diferença de pressão) coloca-se a segunda ponta. Esc cancela.
- Corrente e vazão são calculadas nos conectores: basta **uma** ponta; mesmo assim são desenhados dois cabos, como na prática.
- **Convenção de sinal**: positivo se o potencial ou a pressão é maior na ponta **vermelha** que na **preta**, ou se o fluxo vai da ponta vermelha para a preta.
- Propriedades: filtro elétrico ou fluídico, grandeza medida, mostrar descrição, mostrar símbolo da grandeza (por exemplo U), mostrar unidade, recolocar ou apagar cada ponta, inverter o sentido da medição (troca os cabos).
- Em edição: duplo clique abre as propriedades; Del apaga. Em simulação: um clique abre as propriedades, as pontas podem ser arrastadas, e apagar só pelo menu de contexto.

### 9.3 Diagrama de estados

**OBRIGATÓRIO**:

- Objeto da biblioteca colocado na página; podem existir vários por página, cada um com vários componentes.
- **Arrastar um componente para cima do diagrama** abre a escolha das grandezas a registrar (cada uma com cor); arrastar de novo reabre a escolha.
- Grandezas: posição, velocidade, aceleração, força, posição de comutação, pressão, vazão, abertura, rotação, tensão, corrente, estado digital e demais saídas da classe (as saídas com "diagrama n" no Anexo A são as oferecidas, na ordem do índice).
- **Todos os valores são registrados internamente durante toda a simulação**, então o intervalo exibido pode ser mudado depois.
- Propriedades: intervalo de exibição (início e fim); ajuste automático (mostra toda a duração); rolagem automática com janela dos últimos n segundos; colunas à esquerda (descrição, identificação, grandeza, em qualquer combinação); arquivo de registro (caminho e incremento de tempo; aviso de volume grande com incremento pequeno); cor e preenchimento; camada; lista de componentes e grandezas com marca de seleção, cor, estilo e espessura de linha; acrescentar, apagar e localizar componente.
- Formato do arquivo de registro (proposto): texto com separador, primeira coluna tempo em segundos, uma coluna por grandeza com cabeçalho "identificação.grandeza [unidade]", uma linha por incremento.
- Grandezas discretas (posição de válvula, estado de chave, digital) desenhadas como degraus; contínuas como linhas.
- Opção de registrar só mudanças de estado (RECOMENDADO): grava pontos apenas quando um valor discreto muda ou quando um contínuo varia mais que uma tolerância, para reduzir memória em simulações longas.

### 9.4 Osciloscópio

**OBRIGATÓRIO** em eletrônica:

- Componente com dois conectores (entrada do canal 1) e resistência de entrada de 10 MΩ (parâmetro avançado).
- Até **4 canais**. Os canais 2 a 4 não têm conectores: cada um aponta para a identificação de **outro osciloscópio** do projeto e mostra a tensão medida por ele.
- Clicar no osciloscópio em simulação abre um painel que imita um aparelho real, com controles giratórios: base de tempo (padrão 0,1 s na tela inteira), escala vertical por canal (padrão 10 V), posição horizontal e vertical de cada canal, nível de disparo, modo de disparo (subida ou descida), disparo ligado ou desligado, mostrar ou ocultar cada canal, inverter canal, acoplamento CA (remove o valor médio), modos soma, XY e XYZ, cores de fundo, canais, soma e XY.
- Qualquer número de osciloscópios pode funcionar ao mesmo tempo.
- Amostragem: o núcleo deve fornecer pontos com resolução suficiente para sinais de alguns kHz (exemplo da ajuda: senoide de 1 kHz). Modelo proposto: o osciloscópio força passo máximo de integração de `base_de_tempo / 500` enquanto o painel estiver aberto e guarda os pontos num buffer próprio com disparo.

---

## 10. Acoplamentos por rótulo, chaves e relés

### 10.1 Grupos de ligação permitidos

Cada conector lógico tem um **tipo de ligação**. Um rótulo só liga conectores de tipos compatíveis. Em cada grupo existe uma **origem** (no máximo uma por rótulo) e um ou mais **destinos** (alguns limitados a um). **OBRIGATÓRIO** implementar ao menos os grupos 1 a 8 e 15 a 20; os demais acompanham as classes correspondentes do Anexo A.

| Nº | Origem (no máximo 1) | Destinos |
|---|---|---|
| 1 | Bobina de relé ou contator | Contatos NA, NF, comutador, NA de passagem, NA e NF combinados, duplo NA, duplo NF, triplo NA, triplo NF (quantidade livre) |
| 2 | Marca da régua de distância do cilindro | Os mesmos contatos e sensores de proximidade |
| 3 | Chave manual (botão ou chave com acionamento manual) | Contatos NA, NF e comutador acoplados mecanicamente |
| 4 | Partida suave (soft starter) | Contatos e entrada de comando da partida suave |
| 5 | Bobina (solenoide) no esquema elétrico | Lado de solenoide de uma ou mais válvulas |
| 6 | Bobina de válvula solenoide | Uma válvula alvo |
| 7 | Bobina proporcional | Uma válvula proporcional |
| 8 | Bobina com controle de posição em malha fechada | Uma válvula com regulação de posição do carretel |
| 9 | Acionamento rotativo | Alvos rotativos |
| 10 | Dados de rotação | Alvos de dados de rotação |
| 11 | Veículo | Um alvo de veículo (automotiva) |
| 12 | Freio de veículo | Um alvo de freio (automotiva) |
| 13 | Lâmpada indicadora | Alvos de indicação |
| 14 | Relé de temperatura | Contatos |
| 15 | Pressostato hidráulico | Contatos, pressostato elétrico, alvo de pressostato hidráulico |
| 16 | Pressostato pneumático | Contatos, pressostato elétrico, alvo de pressostato pneumático |
| 17 | Pressostato diferencial pneumático | Um alvo |
| 18 | Sensor de pressão hidráulico ou pneumático (saída analógica) | Um alvo do mesmo domínio e um alvo genérico de sensor de pressão |
| 19 | Sensor de vazão hidráulico ou pneumático | Um alvo do mesmo domínio e um alvo genérico de sensor de vazão |
| 20 | Sensor de posição (codificador de deslocamento) | Um alvo |
| 21 | Sensor de pressão com 1 saída analógica e 1 digital, com 2 digitais, ou com 1 analógica e 2 digitais; sensor de vazão com 1 analógica e 2 digitais | Um alvo correspondente |
| 22 | Ligação pneumática lógica | Um alvo |
| 23 | Interface de motor, de controlador, interface universal | Um alvo correspondente |
| 24 | Esteira transportadora e seu acionamento | Acoplamento entre os dois componentes |

O tipo do contato alvo recebe um atributo de instância conforme a origem (contato de relé, de chave manual, de cilindro, de pressostato, de temperatura), usado para desenhar o símbolo de acionamento automaticamente (10.4) e para as imagens de contatos.

### 10.2 Tipos de contato e numeração

Tipos de contato e pares de terminais usados nas imagens de contatos e relatórios:

| Tipo | Elementos |
|---|---|
| NA (fechador) | um elemento NA |
| NF (abridor) | um elemento NF |
| Comutador | um elemento com terminal comum e dois terminais |
| NA e NF | um NF e um NA com terminal comum |
| NA de passagem | fecha só durante a passagem (pulso) |
| Duplo NA, duplo NF | dois elementos com terminal comum |
| Triplo NA, triplo NF | três elementos independentes (contatos de potência 1-2, 3-4, 5-6) |

Existem duas numerações de terminais (convencional e a da norma atual). A opção global escolhe qual é usada nos símbolos e nas imagens de contatos.

### 10.3 Régua de distância e chaves de cilindro

**OBRIGATÓRIO**:

- No diálogo do cilindro (aba de rótulos de acionamento) ou no diálogo da própria régua: tabela com rótulo, posição inicial e posição final (mm, a partir da posição recuada).
- Ao fechar o diálogo, a **régua aparece sobre o cilindro**. Ela pode ser movida ou copiada para outro cilindro e **encaixa sozinha** quando chega perto de um cilindro. Posições possíveis conforme o tipo de cilindro: sobre o corpo, à frente do corpo (junto à haste avançada) ou nas duas.
- Cada rótulo aparece como um traço com o nome na posição correspondente da régua.
- A chave com o mesmo rótulo fica **acionada enquanto a posição do êmbolo estiver entre a posição inicial e a final**. Com início igual ao fim (por exemplo 35 e 35), a chave é acionada só na passagem por aquele ponto. Modelo proposto: faixa mínima de ±0,5 mm em torno do ponto para que o acionamento seja detectado mesmo em passos de integração grandes, com localização do evento pelo cruzamento de zero de `x - x_ini` e `x - x_fim`.
- Válvulas com acionamento mecânico (rolete, apalpador, rolete escamoteável) recebem o rótulo no conector mecânico (ponta do apalpador, centro do rolete). Rolete escamoteável: aciona só quando o êmbolo passa no sentido definido (modelo proposto: só no avanço, salvo se o símbolo estiver espelhado).
- Sensores de proximidade (magnético, indutivo, capacitivo, óptico) usam a mesma régua; o sensor magnético exige êmbolo com ímã.
- **Codificador de deslocamento**: rótulo especial no cilindro ligado a um codificador; tensão de saída linear entre o mínimo (cilindro recuado) e o máximo (avançado).

### 10.4 Decoração automática dos contatos

**RECOMENDADO**. O programa reconhece pelo rótulo e pela origem o tipo de acionamento do contato e acrescenta o símbolo correspondente ao contato simples: retardo na ligação (relé temporizado com retardo na energização), retardo no desligamento, acionamento mecânico (fim de curso por cilindro), acionamento por pressão (pressostato). Para chaves acionadas pelo êmbolo, o diálogo do contato permite escolher a representação (NA, NF, comutador e variante de desenho). Assim o usuário só precisa dos símbolos simples de contato.

### 10.5 Ligação mecânica representada

Com contatos e a chave (ou relé) selecionados, o comando "criar ligação mecânica" copia o rótulo do elemento principal para os contatos e desenha uma **linha tracejada** entre eles (pode ser movida e apagada como linha). Com só contatos selecionados, um diálogo pede a chave ou relé do projeto. "Ocultar ligação mecânica" remove a linha tracejada e volta a mostrar os rótulos nos contatos; o vínculo lógico continua.

### 10.6 Rótulos na tela

Rótulos são posicionados automaticamente perto do componente ou conector, podem ser arrastados com o mouse ou movidos com as setas (selecionando o rótulo ou o conector). Opção de moldura retangular para rótulos fluídicos e elétricos (global e por texto). "Localizar alvo" no diálogo do rótulo seleciona o componente dono.

### 10.7 Relés

Relé simples, com retardo na energização, com retardo na desenergização, contador (comuta após n pulsos, com entrada de reinício), relé de passagem e variantes do Anexo A. Os contatos ligados pelo rótulo comutam quando a bobina comuta (16.4). Duplo clique abre os parâmetros (tempo, contagem).

---

## 11. Falhas e modo de reparo

**RECOMENDADO** (recurso didático importante; implementar depois do núcleo).

### 11.1 Modelos de falha

- Cada classe pode ter uma lista fixa de modelos de falha (65 classes no Anexo A, mais as linhas de conexão). O usuário não cria modelos novos.
- O parâmetro `error_mode` escolhe o modelo (0 = livre de falhas). Alguns modelos têm parâmetros próprios (por exemplo valor errado de tensão, de resistência, de posição, escala linear).
- Modelos mais frequentes: atuador bloqueado; curto-circuito; corrente interrompida; componente entupido; valor de tensão incorreto; relé não comuta; relé acionado permanentemente; relé não desaciona o contato; curto-circuito na bobina; bobina danificada; válvula de retenção sempre fechada; sempre aberta; valor de resistência incorreto; mau contato; valor de energia incorreto; filamento queimado; escala linear (sensor com ganho errado); atrito elevado; vazamento interno; falha de frequência; disjuntor que não desarma ou que sempre desarma; curto para a terra; compensador de pressão sem função; vazamento entre conectores específicos; todas as vias ligadas numa posição; corrente residual pelo condutor de proteção; pressurizado na posição intermediária; fusível queimado; corrente incorreta; componente sempre fechado, sempre aberto, sempre comuta, sem função, não aciona; alavanca manual girada 90°.
- A física de cada falha é um modo do próprio modelo do componente (por exemplo "entupido" = abertura máxima reduzida a 1 %; "bloqueado" = posição travada; "interrompido" = resistência infinita; "curto" = resistência quase nula). Os valores exatos não são conhecidos; ver 14 a 16 para propostas por família.

### 11.2 Configurações de falha

- Uma **configuração de falha** é um conjunto nomeado de componentes defeituosos com a falha de cada um (e seus parâmetros). Várias configurações são gravadas com a página ou com o projeto.
- Diálogo de gerenciamento: lista de configurações (com opção de mostrar a lista na barra de diagnóstico da faixa), novo, editar, excluir; **proibir alteração do circuito** (vale ao reabrir o arquivo); **permitir simulação sem falhas** (entrada "-" na lista); configuração padrão ao abrir; **senha** para abrir o gerenciamento (sem senha, o aluno só escolhe e simula).
- Diálogo de uma configuração: título único (aparece na lista), descrição (aparece numa faixa no topo da janela durante a simulação), comentário (só no diálogo), **modo de reparo** (determinar a falha específica: abre lista de falhas possíveis e só repara se acertar; substituir o componente inteiro: um clique repara; nenhum: reparo desligado), **cores da faixa de status** (pelo menos um defeito; tudo reparado; cores iguais escondem o resultado), **suprimir animação das linhas** (padrão ligado, para obrigar o uso de instrumentos), duração da marca de resultado (permanente, por alguns segundos, nunca), listas "componentes sem defeito" e "componentes com defeito" com setas para mover, árvore de páginas disponíveis, falha escolhida por linha e botão de parâmetros, opção de listar também objetos sem identificação.

### 11.3 Reparo durante a simulação

1. O aluno escolhe a configuração na lista da faixa e inicia a simulação. A faixa no topo mostra título e descrição com a cor "há defeitos" (padrão amarelo).
2. Mede com instrumentos (virtuais ou componentes).
3. Clica no botão de reparo: o cursor muda. Clica no componente ou na **linha** suspeita.
4. Conforme a configuração, escolhe a falha suspeita numa lista.
5. Resultado: marca verde (acertou; o componente volta a funcionar na hora) ou X vermelho (errou), pelo tempo configurado. **O modo de reparo se desliga após cada tentativa** (reparo deve ser ação consciente).
6. Quando todos os defeitos forem reparados, a faixa muda para a cor "tudo intacto" (padrão verde).

Registro recomendado (OPCIONAL): número de tentativas e tempo até o reparo completo, para uso do professor.

---

## 12. GRAFCET

**OBRIGATÓRIO** em nível de desenho e simulação, conforme IEC 60848, com as particularidades abaixo.

### 12.1 Modos

| Modo | Efeito | Moldura da página em simulação |
|---|---|---|
| Somente desenho | O GRAFCET não é simulado nem animado. | cinza |
| Observação | O GRAFCET lê variáveis do circuito, evolui e é animado, mas suas ações não alteram o circuito. | azul |
| Controle | Lê e **escreve** variáveis do circuito: aciona botões e válvulas manuais, ajusta válvulas de fluxo, muda resistências. Só variáveis ajustáveis em simulação podem ser escritas. | vermelha |

O modo é definido nas opções globais, por nó do projeto ou por página. Um GRAFCET ligado a um componente CLP-GRAFCET (12.7) é sempre simulado isolado e tem moldura própria.

### 12.2 Elementos

- **Etapa** (passo): nome obrigatório (numeração automática), tipo normal ou inicial, macroetapa (prefixo M automático), entrada de macro (E) e saída de macro (S), etapa envolvente com lista de GRAFCETs parciais envolvidos, marca de "ligação de ativação" para etapas internas que devem ativar junto com a envolvente. Conectores de entrada, saída e de ação. Ativa: ponto dentro da etapa e moldura verde.
- **Transição**: condição (expressão), descrição alternativa (texto exibido no lugar da fórmula), informação de alvo (nome da etapa de destino, para interromper a ligação gráfica), GRAFCET parcial a que pertence. Condição verdadeira: transição em verde, mesmo que não esteja habilitada.
- **Ação**: tipo (enumeração `GrafcetActionType`: atribuição contínua = 0, atribuição condicional = 1, na ativação = 2, na desativação = 3, no disparo da transição = 4, em evento = 5, ordem de forçamento = 6), variável ou saída, condição ou evento, alocação (expressão do valor, para ações memorizadas), descrições alternativas da condição e da alocação, GRAFCET parcial e etapas alvo (forçamento), condição de monitoramento e tempo de tolerância (12.8). Ações podem se ligar a etapas ou a outras ações; basta encostar uma na outra (conectores sobrepostos se ligam sozinhos). Durante a simulação, o valor da variável aparece entre parênteses depois do nome.
- **Derivação em T** do GRAFCET, **sincronização** (barra dupla para divergência e convergência em E), **moldura de GRAFCET parcial** (nome com prefixo G automático no canto inferior esquerdo, redimensionável; todos os elementos do parcial devem ficar inteiros dentro da moldura).
- Opção de exibição (faixa Exibir): por elemento, usar designação quando existir, ou sempre mostrar a fórmula.

### 12.3 Variáveis

| Tipo | Forma | Valor |
|---|---|---|
| Variável de ação | nome livre (sem espaços, sem nomes de funções) | definida pelas ações; inicial 0 |
| Variável de etapa | `X` + nome da etapa (por exemplo `X12`) | 1 se a etapa está ativa |
| Etapa de outro GRAFCET parcial | `G1.X2` (dentro do parcial 1, basta `X2`) | idem |
| Macroetapa, entrada e saída de macro | `XM`, `XE`, `XS` + nome | idem |
| GRAFCET parcial | `XG` + nome | 1 se alguma etapa do parcial está ativa |
| Variável de componente | `identificação.variável` (por exemplo `-M1.U`, `-S1.state`, `-MM1.F_ext`) ou apelido do usuário | valor da simulação; para chaves manuais existe apelido automático igual à identificação (`-S1` equivale a `-S1.state`) |

- Variáveis de componentes exigem identificação dada pelo usuário (sem "?"). A posição de uma válvula direcional é `pos` (posições contadas da esquerda para a direita a partir de 1); a variável interna de posição desejada não deve ser usada.
- Unidades em expressões: uma variável de circuito pode receber unidade entre colchetes (por exemplo `1.3.v [m/s]`), convertida antes da comparação.
- Todas as variáveis começam em 0 na partida.

### 12.4 Expressões

- Operadores lógicos: `+` (OU), `*` (E), `NOT` (negação; com termo composto exige parênteses: `NOT (a + b)`).
- Bordas: `RE` (subida) e `FE` (descida), com parênteses para termos compostos: `RE (X1 * X2)`.
- Retardo: `t1 s / termo / t2 s` fica verdadeiro t1 após a borda de subida do termo e volta a falso t2 após a borda de descida; forma curta `t1 s / termo` (t2 = 0). Limite de tempo: `NOT (t s / termo)`. Unidades de tempo: d, h, m, s, ms, combináveis (`2s500ms`).
- Comparações entre colchetes viram booleanos: `[C > 6] * X1`. Sozinha numa condição, a comparação dispensa colchetes.
- Aritmética: `+ - * /`, `^` (potência), `abs`, `sign` (sinal: +1, 0, -1), `max` e `min` de dois números, `sqrt`, `exp`, `log` (natural), `sin`, `cos`.
- Em contexto aritmético, `+` e `*` são soma e produto; em contexto lógico, OU e E. Modelo proposto: o analisador decide pelo tipo dos operandos (booleano quando ambos são variáveis de etapa, de ação usadas como lógicas ou comparações; numérico caso contrário). Booleanos valem 1 e 0 em contexto numérico.
- O diálogo tem botões que inserem as funções. Expressões inválidas aparecem em vermelho e impedem a simulação.

### 12.5 Regras de evolução

1. Uma transição está **habilitada** quando todas as etapas imediatamente anteriores estão ativas. É **disparada** quando está habilitada e sua condição vale 1.
2. Todas as transições disparáveis são disparadas **simultaneamente** e sem duração.
3. Disparar desativa as etapas anteriores e ativa as seguintes. Se uma etapa é ao mesmo tempo desativada e ativada, ela **permanece ativa**.
4. **Evolução fugaz**: após um disparo, as condições são reavaliadas no mesmo instante; se outra transição ficar disparável, ela dispara também (etapas instáveis). As ações contínuas das etapas instáveis **não** aparecem; as alocações das ações memorizadas dessas etapas **são** executadas (disparo virtual). Um laço de etapas é percorrido **no máximo uma vez** por instante.
5. **Seleção de sequência**: ramos alternativos não precisam ser exclusivos (o programa não verifica); se várias transições de saída estiverem disparáveis, todas disparam.
6. Ações contínuas (atribuição): a variável vale 1 enquanto a etapa estiver ativa e a condição (se houver) for verdadeira; 0 caso contrário. Se várias ações contínuas atribuem a mesma variável, vale o OU de todas.
7. Ações memorizadas (alocação): o valor muda só no evento (ativação da etapa, desativação, disparo da transição ligada, ou evento da condição enquanto a etapa estiver ativa) e se mantém até outra alocação.
8. Misturar atribuição contínua e alocação na mesma variável não é verificado; o resultado é indefinido no programa de referência. **Modelo proposto**: alocações são aplicadas primeiro no instante, depois as atribuições contínuas sobrescrevem as variáveis que tiverem alguma atribuição ativa; gerar aviso na verificação do desenho.
9. Ordens de forçamento sobre um GRAFCET parcial (exemplo com o parcial 12): `G12 {8, 9, 11}` impõe a situação com essas etapas ativas; `G12 {*}` congela a situação atual; `G12 {}` (ou só `G12`) desativa todas as etapas; `G12 {INIT}` impõe a situação inicial. Um parcial forçado não evolui por suas transições enquanto a ordem estiver ativa. O diálogo tem uma máscara para montar a ordem.
10. Etapa envolvente: ao ser ativada, ativa as etapas marcadas com ligação de ativação nos parciais envolvidos; ao ser desativada, desativa todas as etapas desses parciais. O nome da envolvente aparece no canto superior esquerdo da moldura do parcial enquanto ativa.
11. Na partida: ativar as etapas iniciais e os parciais sem forçamento; aplicar as ações; resolver a evolução fugaz inicial.

### 12.6 Acoplamento com a simulação física

- O GRAFCET é avaliado em todo evento da simulação e a cada intervalo de saída (1 ms). Condições com comparações de variáveis contínuas viram funções de cruzamento de zero, para que a transição dispare no instante correto (18.2).
- No modo controle, as escritas do GRAFCET entram como comandos na mesma fila das ações do usuário e são aplicadas no mesmo instante (sem atraso de um passo), seguidas de nova iteração até ponto fixo entre lógica discreta e GRAFCET.
- Retardos usam temporizadores do próprio integrador (eventos de tempo), não o relógio de parede.

### 12.7 Componente CLP-GRAFCET

- Componente elétrico com 8 entradas `I0` a `I7` e 8 saídas `Q0` a `Q7` (nomes alternativos opcionais), alimentação 24 V, ligado a um GRAFCET na mesma página ou em páginas indicadas ("páginas relacionadas").
- O GRAFCET ligado é simulado **isolado**: só enxerga as entradas e saídas do CLP, qualquer que seja o modo global.
- Entrada digital vale 1 se a tensão no terminal for **pelo menos 17 V**. Saída digital diferente de 0 gera **24 V** no terminal.
- Opção por canal de tratar entrada ou saída como **analógica**: a variável recebe a tensão aplicada; a saída gera tensão igual ao valor.
- Sem alimentação, o CLP não funciona (saídas em 0 V, entradas ignoradas).

### 12.8 Monitoramento

- Cada ação pode ter uma **condição de monitoramento** e um **tempo de tolerância**. Enquanto a ação estiver ativa, se a condição valer 0, a ação recebe a cor "condição falsa" (padrão amarelo); se continuar falsa além da tolerância, a ação **falha** e recebe a cor "falhou" (padrão vermelho).
- Opções globais, por nó ou página: habilitar monitoramento, cores, **pausar a simulação** quando uma ação falhar, **tocar som** quando falhar.
- O diálogo oferece **modelos de condição** (por exemplo "cilindro está no intervalo" com limites x1 e x2, "cilindro avança", "pressão acima de"): escolher modelo, componente (com procura), ver variáveis e unidades usadas, ajustar parâmetros, e a fórmula gerada é copiada para o campo.
- Exemplo de referência: ação que aciona uma válvula solenoide com condição "velocidade do cilindro maior que um valor pequeno" e tolerância de 1 s; se a válvula de fluxo for fechada, a ação fica amarela e depois vermelha, e a simulação pausa.

---

## 13. Comunicação externa

### 13.1 Servidor OPC UA

**RECOMENDADO**:

- Liga e desliga na página Simulação ou nas opções; porta padrão 4840 (`opc.tcp://localhost:4840`).
- Ao iniciar uma simulação, **todas as variáveis de parâmetro** dos componentes com identificação do usuário (que não começa com "?") ficam disponíveis. Hierarquia: projeto, componentes, variáveis.
- Atributos expostos: tipo (Double, Int32, Boolean), unidade, faixa, leitura ou leitura e escrita. O servidor entrega sempre os mesmos dados a todos os clientes (unidades e faixas no modelo do programa, conversões no cliente).
- Opções: identificadores de nó numéricos ou textuais; identificadores detalhados começando pela descrição do projeto; gravar arquivo com a lista de nós.
- Segurança: certificados próprios da aplicação; documentar como o usuário confia manualmente em certificados rejeitados (pastas de certificados confiáveis e rejeitados da pilha OPC UA).

### 13.2 Cliente OPC UA

- Ligações de variáveis definidas no diálogo do componente ou, de forma mais prática, na aba "Variáveis OPC" da página ou do projeto: botão acrescentar, escolher a variável do simulador (árvore de componentes e parâmetros) e a variável do servidor (diálogo que lista os servidores OPC UA em execução e suas variáveis).
- Cada ligação tem **fator** e **deslocamento**: `valor_destino = fator · valor_origem + deslocamento`.
- Leitura e escrita nos dois sentidos são possíveis; o papel de cliente ou servidor depende do outro programa.
- **Conversão de tipos**: variáveis do simulador são Double, Int32 ou Boolean; as do outro lado podem ser Double, Int32, Byte ou Boolean. Decimais são arredondados ou truncados nas conversões para inteiro. Booleano para número: verdadeiro = 1, falso = 0. Número para booleano: `|x| < 1` é falso, `|x| ≥ 1` é verdadeiro.
- O acoplamento é só numérico: dois projetos ligados por OPC não formam um sistema físico único.

### 13.3 OPC clássico e DDE

**OPCIONAL** (tecnologias antigas do Windows):

- Usam os componentes de entrada e saída do módulo de E/S (8 bits digitais, ou 2 saídas e 4 entradas analógicas), escolhendo "ligação por OPC" (servidor e item, com botões de escolha) ou "ligação por DDE" (servidor = nome global do simulador, tópico, item ou rótulo).
- DDE precisa ser habilitado nas opções (desligado por padrão) e tem nome de servidor global configurável.

### 13.4 Módulo de E/S USB

**OPCIONAL** (depende de hardware próprio; na reescrita, definir um protocolo aberto):

- Componentes de E/S com **8 entradas ou saídas digitais**, ou **2 saídas analógicas e 4 entradas analógicas**. Cada componente indica porta serial (ou automática: procura em todas as portas COM, inclusive virtuais de conversores USB), número do módulo e número da porta.
- Faixa de tensão analógica: 0 a 10 V ou -10 a 10 V.
- Cor dos indicadores de conexão para "ligado" e para "sem ligação ou com falha".
- Se nenhum módulo é encontrado na partida, aviso; a simulação pode seguir, mas não procura mais até a próxima partida. Se a conexão cai durante a simulação, a simulação continua e o programa tenta reconectar; ao reaparecer o módulo na mesma porta, a comunicação volta.
- Opção de numerar portas digitais e analógicas a partir de 1.

### 13.5 Outros dispositivos

- **Controle de jogo**: 8.5.
- **Mouse 3D** (OPCIONAL): navegação (deslocar e zoom) na área de desenho.

---

## 14. Física pneumática

Esta seção descreve os modelos físicos dos componentes pneumáticos. As fórmulas marcadas como "da referência" foram confirmadas no texto de ajuda do programa de referência. Os valores padrão vêm dos metadados dos componentes (Anexo A). O que não pôde ser confirmado aparece como **Modelo proposto**: é uma escolha fisicamente coerente que reproduz o comportamento descrito, e a próxima implementação pode trocá-la se os testes da seção 21 continuarem passando.

### 14.1 Hipóteses gerais

**OBRIGATÓRIO**:

- O ar é gás ideal com constante R = 288 J/(kg·K) e temperatura constante T0 = 293,15 K em todo o circuito (processo isotérmico). Não existe modelo térmico de compressão ou expansão.
- Variáveis internas: pressão **absoluta** p [Pa] em cada nó e vazão **mássica** ṁ [kg/s] em cada conector, positiva quando entra no componente (3.1).
- Pressão atmosférica p_atm = pressão ambiente da página (padrão 1000 hPa, ou seja 0,1 MPa). Escapes, silenciadores e conectores abertos descarregam para p_atm.
- Pressões mostradas na tela e pressões de ajuste dos componentes (pressão de trabalho, de abertura, de comutação, de mola) são **relativas**: p_rel = p − p_atm.
- A massa do ar nas linhas e a propagação de ondas de pressão são desprezadas.
- Atrito e massa das peças internas das válvulas não são modelados; as válvulas comutam por balanço de forças com tempos fixos (14.7).
- Toda vazão volumétrica mostrada em l/min é **vazão normal**, referida à condição normal física (0 °C, 101 325 Pa, ρn = 1,293 kg/m³):

```
q [l/min] = 60 · ṁ [g/s] / ρn = 46,405 · ṁ [g/s]
q [m³/s]  = ṁ [kg/s] / ρn
```

- Para converter uma vazão referida a outro estado (p em Pa, T em K) em vazão normal: `q_nN = q_N · (273,15 · p) / (T · 101 325)`.

### 14.2 Modelo de vazão da norma ISO 6358

Todo elemento que deixa o ar passar entre dois nós usa duas características: a **condutância sônica C** e a **razão crítica de pressão b**. Sejam p1 a pressão a montante e p2 a jusante (p1 ≥ p2), ambas absolutas, e T1 a temperatura a montante (aqui sempre T0). Da referência:

```
se p2/p1 ≤ b (escoamento crítico, velocidade do som na seção mínima):
    ṁ = C · p1 · ρ0 · √(T0/T1)

se p2/p1 > b (escoamento subcrítico, aproximação por elipse):
    ṁ = C · p1 · ρ0 · √(T0/T1) · √( 1 − ((p2/p1 − b) / (1 − b))² )
```

- ρ0 = 1,1845 kg/m³ (condição técnica: 293,15 K, 100 000 Pa). Como T1 = T0, o fator √(T0/T1) vale 1.
- Unidades da norma: C em l/(s·bar), p1 em bar absoluto, resultado em g/s. Em SI: `C_SI [m³/(s·Pa)] = C · 10⁻⁸`, e `ṁ [kg/s] = C_SI · p1 [Pa] · ρ0`.
- No regime crítico a vazão não depende de p2: baixar a pressão a jusante não aumenta a vazão.
- **Sentido reverso**: se p2 > p1, aplicar a mesma fórmula com os papéis trocados e sinal negativo. O elemento é simétrico, salvo quando o componente diz o contrário (retenção, escape rápido).
- **b = 0,4** para todos os componentes, exceto o silenciador (b = 0,3). O usuário não edita b.
- **Regularização perto de Δp = 0** (OBRIGATÓRIO ter alguma; valores são Modelo proposto): a derivada de ṁ em relação a p2 tende ao infinito quando p2 → p1, o que atrapalha integradores implícitos. Para r = p2/p1 acima de r_lam = 0,999, usar a reta `ṁ = ṁ(r_lam) · (1 − r) / (1 − r_lam)`, que é contínua com a elipse em r_lam e passa por zero em r = 1.

**Conversão da vazão nominal padrão q_nN em C** (OBRIGATÓRIO). A tela pede q_nN em l/min; o modelo precisa de C. As condições nominais são: ar a 20 °C, p1 = 0,7 MPa absoluto, p2 = 0,6 MPa absoluto (6 bar relativo na entrada, 1 bar de queda). Com b = 0,4:

```
r = 6/7 = 0,857143
fator = √(1 − ((r − 0,4)/0,6)²) = 0,647689
ṁ [g/s] = C · 7 · 1,1845 · 0,647689 = 5,37032 · C
q_nN [l/min] = 46,405 · ṁ = 249,21 · C
C = q_nN / 249,21          (C em l/(s·bar))
```

| q_nN (l/min) | C (l/(s·bar)) | Uso típico |
|---|---|---|
| 60 | 0,2408 | Válvula direcional configurável (padrão) |
| 100 | 0,4013 | Estrangulador variável (padrão) |
| 500 | 2,006 | Linha longa (padrão) |
| 1000 | 4,013 | Fonte de ar (vazão máxima, não é C) |

- **Silenciador**: condições p1 = 0,7 MPa absoluto, p2 = p_atm, b = 0,3. O escoamento é crítico, logo `q_nN = 46,405 · 7 · 1,1845 · C = 384,77 · C`. O padrão armazenado é 2050 l/min, que dá C = 5,328. O texto de ajuda da referência cita C = 5,47 (que daria cerca de 2105 l/min). Adotar a conversão a partir do parâmetro armazenado e aceitar 5,47 como arredondamento do texto.
- Em componentes de seção variável, q_nN refere-se à abertura máxima (C_max).
- A condutância de várias restrições em série não é calculada por fórmula fechada: cada restrição é um elemento entre dois nós, e os nós intermediários têm volume (14.3).

### 14.3 Nós pneumáticos e formação de pressão

**OBRIGATÓRIO** (da referência):

```
dp/dt = (R · T0 / V) · Σ ṁ_entrando
```

- Cada nó tem volume padrão V = 10⁻⁶ m³. Volumes próprios de componentes (fonte de ar, reservatório, linhas longas) definem o volume do nó em que estão; Modelo proposto: `V_nó = máx(10⁻⁶ m³, Σ volumes próprios ligados ao nó)`, de modo que a fonte com o volume mínimo de 0,001 l deixa o nó com 10⁻⁶ m³ e a de 0,1 l com 10⁻⁴ m³. Câmaras de cilindro formam nós internos (abaixo).
- Câmara de cilindro (Modelo proposto, coerente com as equações de vazão da referência em 14.10): a câmara 1 é um nó com volume variável `V1(x) = V_nó + A1·x`; a câmara 2, `V2(x) = V_nó + A2·(x_max − x)`. A equação de pressão da câmara é `dp/dt = (R·T0·ṁ_entrando − p·dV/dt) / V`.
- Teste de referência (21.2): com ṁ = 10⁻⁴ kg/s entrando num nó de 10⁻⁶ m³, `dp/dt = 288 · 293,15 / 10⁻⁶ · 10⁻⁴ = 8 442 720 Pa/s`; para subir 2 MPa são necessários 0,237 s.

### 14.4 Fonte de ar comprimido e compressores

Parâmetros (Anexo A, classe da fonte de ar): pressão de trabalho `pNom` 0,6 MPa (faixa −0,1 a 2 MPa), vazão máxima `qNom` 1000 l/min (0 a 5000), volume `vol` 0,1 l (0,001 a 1000 l). Saídas: pressão de trabalho e pressão atual.

Comportamento da referência: enquanto a pressão de trabalho não é atingida, a fonte entrega a vazão máxima; perto da pressão de trabalho a vazão cai e chega exatamente a zero nela. A pressão no conector resulta da resistência do circuito ligado. A fonte contém um regulador de pressão.

Modelo proposto:

```
ṁ_max = qNom / 46,405                 (g/s)
p_set = p_atm + pNom
Δp_r  = max(0,005 · |pNom|, 1 kPa)    faixa de regulação implícita
ṁ_saída = ṁ_max · clamp((p_set − p) / Δp_r, −1, 1)
```

- O ramo negativo (alívio) deixa o regulador descarregar quando a pressão do circuito fica acima do ajuste, por exemplo depois de o usuário baixar `pNom` com o controle deslizante durante a simulação.
- `vol` é um volume ligado ao nó de saída. Com o padrão de 0,1 l a pressão sobe 100 vezes mais devagar que num nó simples; o teste 21.2 usa o mínimo, 0,001 l.
- `pNom` negativo transforma a fonte em fonte de vácuo (limite −0,1 MPa).
- Compressor e compressor de vazão variável: mesmo modelo; no variável a vazão máxima pode ser mudada durante a simulação.
- Unidade de tratamento de ar (representação simplificada ou completa): regulador de pressão (14.6) com manômetro, em série com filtro e lubrificador. Filtro, secador, resfriador, lubrificador e drenos isolados são elementos de passagem com perda desprezível (Modelo proposto: elemento ISO 6358 com q_nN = 5000 l/min, ou conexão ideal).
- Válvula de partida suave (unidade de conservação com válvula de abertura e fechamento): Modelo proposto: válvula 3/2 que, ao abrir, enche a linha por um estrangulador até cerca de 50 % da pressão de entrada e então abre a passagem total.

### 14.5 Componentes de seção constante

Da referência: componentes cuja seção só muda por ajuste manual usam a fórmula ISO 6358 com C constante e b = 0,4. Em componentes ajustáveis com nível de abertura L (0 a 100 %):

```
C = L · C_max / 100        (C_max obtido do q_nN do componente)
```

| Componente | Parâmetros e padrões | Observações |
|---|---|---|
| Estrangulador e placa de orifício | q_nN | Fixos |
| Válvula reguladora de fluxo, placa de orifício variável | `level` 100 %, q_nN 100 l/min | `level` é controle deslizante durante a simulação |
| Reguladora de fluxo unidirecional (e versão dupla) | nível, q_nN do estrangulador | Estrangulador em paralelo com retenção (14.6) que abre no sentido livre |
| Silenciador | q_nN 2050 l/min, b = 0,3 | Também usado nos escapes desenhados com silenciador |
| Linha longa no modo "resistência simples" | q_nN 500 l/min | Ver 14.9 |

- Falha "componente entupido": usar o q_nN de falha (padrão 10 l/min) no lugar do nominal.
- Quando L = 0 o elemento fica fechado (vazão zero). Isso é permitido porque todo nó tem volume e o sistema continua bem posto.

### 14.6 Componentes de seção dependente da pressão

Da referência: retenções, válvulas de pressão e compensadores abrem contra uma mola (ou fecham). A pressão de ajuste é convertida em pré-carga da mola; o curso é proporcional às forças das pressões nas áreas efetivas; a condutância é proporcional ao curso; massa e atrito das peças móveis são ignorados.

Lei geral (OBRIGATÓRIO na forma; nomes dos parâmetros conforme o Anexo A):

```
x = clamp((Δp_controle − p0) / dp, 0, 1)     fração de abertura
C = x · C_max
```

- `p0` é a pressão de abertura (pré-carga) e `dp` a **faixa de regulagem de pressão** (`dpEnd` ou `dp1` no Anexo A): a pressão adicional para a abertura total.
- Para válvulas que **fecham** com a pressão (redutoras, compensadoras normalmente abertas), usar `x = clamp((p0 − Δp_controle)/dp, 0, 1)`.
- A variável x é a saída de animação `PIC_x`.

| Componente | Δp de controle | Padrões | Notas |
|---|---|---|---|
| Retenção sem mola | p_entrada − p_saída | q_nN 136 l/min | Modelo proposto: p0 = 0 e dp = 0,005 MPa |
| Retenção com mola | p_entrada − p_saída | p0 0,1 MPa, dp 0,05 MPa, q_nN 136 | |
| Retenção pilotada para abrir | sentido livre como acima; no sentido bloqueado abre quando `p_X · a ≥ p_bloqueado + p0` | relação de áreas `ratio` 3,3, q_nN 108 | x = máximo das duas aberturas |
| Retenção com piloto para fechar | como retenção, mas `x = 0` quando `p_X` ≥ p_entrada | | Modelo proposto |
| Redutora de pressão (2 vias) | `p0 − p_saída` (fecha) | p0 0,4 MPa, dp 0,05 MPa, q_nN 300 | Mantém a pressão de saída |
| Regulador com alívio (3 vias) | entrada como acima; escape abre com `p_saída − p0` | | Modelo proposto: mesma faixa dp para o escape |
| Compensadora de pressão normalmente aberta e normalmente fechada | diferença entre as duas tomadas de pressão | ajustável nas versões variáveis | |
| Alternadora (OU) | p1 − p2 das duas entradas | | Liga a saída à entrada de maior pressão |
| Simultaneidade (E) | p1 − p2 das duas entradas | | Liga a saída à entrada de **menor** pressão |

Alternadora e simultaneidade (Modelo proposto): uma posição de esfera `s = clamp((p1 − p2)/0,005 MPa, −1, 1)`. Na alternadora, `C1 = C_max·(1 + s)/2` e `C2 = C_max·(1 − s)/2`; na simultaneidade os papéis se invertem. Com as duas entradas sem pressão a saída fica ligada às duas, como numa esfera solta.

### 14.7 Válvulas direcionais

**Configuração**: número de posições (2 a 4 caixas), caminhos de cada caixa, acionamentos de cada lado, molas, pilotagem e posição normal são definidos no editor de válvulas (5.7). A posição de repouso e o desenho do símbolo saem dessa configuração.

**Vazão** (da referência): cada caminho aberto da caixa ativa entre dois conectores é um elemento ISO 6358 com C obtido do q_nN da válvula (padrão 60 l/min) e b = 0,4. Conectores bloqueados na caixa ativa não têm vazão. Um conector de escape sem linha descarrega para a atmosfera (ou pelo silenciador desenhado).

**Parâmetros de comutação** (metadados da classe base das válvulas configuráveis; os mesmos para pneumática e hidráulica):

| Ident | Significado | Padrão |
|---|---|---|
| `onDelay` | Tempo de acionamento (curso do carretel ao ser acionado) | 0,02 s |
| `offDelay` | Tempo de retorno por mola | 0,03 s |
| `F_min` | Força mínima para comutar o estágio principal | 20 N |
| `F_min_pilot` | Força mínima para comutar o estágio piloto | 15 N |
| `F_spring` | Força da mola de retorno | 30 N |
| `F_EL`, `F_ER` | Força do solenoide esquerdo e direito, com tensão ≥ `vMin` | 70 N |
| `vMin` | Tensão mínima do solenoide | 20 V |
| `F_ML`, `F_MR` | Força de acionamento mecânico ou muscular | 100 N |
| `areaL`, `areaR` | Área de acionamento por pressão (piloto direto) | 1 cm² |
| `areaPilotL`, `areaPilotR` | Área do estágio principal quando há pré-estágio piloto | 1 cm² |
| `areaAirSpringL`, `areaAirSpringR` | Área da mola pneumática | 0,5 cm² |
| `pilotL`, `pilotR` | Tipo de pilotagem: sem piloto, piloto interno, piloto externo, mola pneumática interna, mola pneumática externa | sem piloto |
| `dirL`, `dirR` | Sentido de atuação do rolete (para frente, para trás, ambos) | ambos |
| `springL`, `springR` | Há mola de retorno do lado | conforme o símbolo |
| `posNoMax`, `posNoInit` | Número de posições e posição normal | conforme o símbolo |
| `posNoWanted` | Posição desejada (entrada externa, por exemplo OPC) | 0 (sem pedido) |
| `qNN` (pneumática) ou `rT` (hidráulica) | Vazão nominal padrão por caminho, ou resistência de uma borda | 60 l/min ou 0,164 bar·min²/l² |

O texto de ajuda da referência descreve uma versão anterior com 25 N para o solenoide, 30 N para o acionamento mecânico e 0,5 cm² para sinais de pressão não dominantes. Usar os valores da tabela, que são os dos metadados atuais.

**Balanço de forças** (princípio da referência; algoritmo detalhado é Modelo proposto):

```
para cada lado S em {esquerdo, direito}:
    F_S = 0
    se solenoide do lado S e |U_bobina| ≥ vMin: F_S += F_ES
    se acionamento mecânico ou muscular do lado S ativo
       (e, para rolete com sentido, se o came passa no sentido dirS): F_S += F_MS
    se piloto de pressão direto do lado S: F_S += max(p_rel_piloto, 0) · areaS
    se mola pneumática do lado S: F_S += max(p_rel_fonte, 0) · areaAirSpringS
       (fonte interna: conector de alimentação da válvula; externa: conector próprio)
    se o lado S tem pré-estágio piloto:
        o pré-estágio comuta se a soma das forças de comando ≥ F_min_pilot;
        comutado, aplica F_S = max(p_rel_pilotagem, 0) · areaPilotS ao estágio principal
        (pilotagem interna: conector 1 nas válvulas pneumáticas, exceto 8/n que usa o 3;
         em hidráulica, P nas válvulas 2/n, 3/n e 4/n e A nas demais; externa: conector próprio)

ΔF = F_esq − F_dir
se ΔF ≥ F_min:       posição alvo = caixa do lado esquerdo
senão se −ΔF ≥ F_min: posição alvo = caixa do lado direito
senão:
    se há mola de retorno com F_spring ≥ F_min: posição alvo = posição normal (centro nas válvulas de 3 posições centradas por mola)
    senão: mantém a posição atual (válvula de impulso, detenção)
```

- A mola só consegue retornar a válvula se `F_spring ≥ F_min` (da referência: o retorno por mola só atua quando a força de comutação passa de 20 N).
- Com os padrões, um piloto de pressão de 1 cm² comuta a partir de 0,2 MPa relativos, e uma válvula com pré-estágio piloto precisa de pelo menos 0,2 MPa no conector de pilotagem.
- O usuário sempre pode forçar a válvula clicando no acionamento manual (8.5): botão pulsante enquanto pressionado, detenção alterna.
- **Dinâmica da comutação**: ao mudar a posição alvo, o carretel percorre linearmente o caminho entre as caixas em `onDelay` (indo para uma posição acionada) ou `offDelay` (voltando por mola). Durante o percurso, s ∈ [0,1] indica o avanço; a condutância de cada caminho é `C = (1 − s)·C_caixa_origem + s·C_caixa_destino` (Modelo proposto). Em válvulas de 3 posições, passar de um lado ao outro atravessa o centro.
- Variável de animação: posição contínua do carretel (0 = primeira caixa), usada para deslocar a camada do carretel no símbolo (19.4) e para o diagrama de estados.
- Mudança de posição gera evento de "mudança de estado" (8.1) e som de válvula, se configurado.
- Falhas (11.1): "atuador bloqueado" impede a comutação; "pressurizado em posição intermediária" liga todos os conectores na posição de transição; em hidráulica, "todas as portas conectadas na posição 2".

### 14.8 Reservatório de ar

Da referência: o reservatório é composto internamente por um volume, onde a pressão se forma, e por um bocal de resistência mínima com **C = 20** (b = 0,4) pelo qual o ar entra:

```
dp2/dt = (R · T0 / V) · ṁ          ṁ = vazão ISO 6358 pelo bocal
```

Parâmetros: volume `vol` (padrão 0,4 l), pressão inicial `p0` (padrão 0, relativa). A pressão inicial do volume é `p_atm + p0`.

### 14.9 Linhas pneumáticas

Por padrão as linhas são ideais (3.3). O componente "linha longa" e as linhas desenhadas com modelo físico escolhido nas propriedades usam um destes modelos (`model-type`):

| Valor | Modelo | Parâmetros |
|---|---|---|
| 0 | Conexão ideal | nenhum |
| 1 | Resistência simples | q_nN (padrão 500 l/min), elemento ISO 6358 com b = 0,4 |
| 2 | Modelo empírico | comprimento L (padrão 0,5 m), diâmetro interno d (padrão 2,5 mm) |

A opção global "tratar linhas como ideais" força o modelo 0 em todas.

Modelo empírico (Modelo proposto, escoamento compressível isotérmico com atrito):

```
A = π·d²/4 ;  G = ṁ/A ;  μ_ar = 1,81·10⁻⁵ Pa·s ;  Re = |G|·d/μ_ar
λ = 64/Re (Re < 2300) ; λ = 0,3164·Re^(−0,25) (Re ≥ 4000) ; interpolação linear entre 2300 e 4000
p1² − p2² = G·|G| · R·T0 · (λ·L/d + 2·ln(p1/p2))
limite de bloqueio: |G| ≤ p2 / √(R·T0)
```

- Resolver ṁ dado p1 e p2 por Newton com λ atualizado (duas ou três iterações bastam), regularizado perto de Δp = 0 como em 14.2.
- O volume interno A·L é dividido igualmente entre os nós das duas pontas.
- Falha "componente entupido": q_nN de falha (padrão 10 l/min) com o modelo 1.

### 14.10 Cilindros pneumáticos

**Configuração** (editor do cilindro): simples ou dupla ação (conectores de cada lado), haste de um lado, dos dois lados ou passante, acoplamento magnético ou carro (cilindros sem haste), mola de retorno de um lado, amortecimento de fim de curso (sem, fixo, ajustável), sensor de posição linear por rótulo, carga externa, perfil de força. O símbolo se ajusta à configuração (5.7).

**Parâmetros** (padrões pneumáticos do Anexo A):

| Ident | Significado | Padrão |
|---|---|---|
| `d_piston`, `d_rod` | Diâmetros do êmbolo e da haste | 20 mm, 8 mm |
| `A_piston`, `A_ring` | Áreas derivadas dos diâmetros (editar uma recalcula o diâmetro) | calculadas |
| `xMax`, `xStart` | Curso máximo e posição inicial | 200 mm, 0 |
| `alpha` | Ângulo de montagem (0° horizontal, 90° vertical com avanço para cima) | 0° |
| `F_extern_const`, `use_F_const` | Força externa constante (controle deslizante, entrada externa) | 0 N |
| `F_var_ex`, `F_var_re` | Perfis de força por posição no avanço e no retorno, pares {x, F} | {0, 0} |
| `m_cyl` | Massa móvel do êmbolo e haste (calculada se `auto_mass`) | 0,3 kg |
| `m_ext`, `mu_B_ext`, `mu_M_ext` | Massa da carga externa, coeficientes de atrito estático e de deslizamento | 0 kg, 0,15, 0,1 |
| `v_crit` | Velocidade limite de aderência | 0,01 m/s |
| `dp_ref`, `v_ref`, `F_ref`, `F_stat` | Atrito do êmbolo: pressão e velocidade de referência, atrito total em `dp_ref` e `v_ref`, força de arranque em `dp_ref` (calculados se `auto_friction`) | 6 bar, 1 m/s, 120 N, 12 N |
| `p_spring_min`, `p_spring_max` | Mola expressa como pressão equivalente em x = 0 e x = x_max | 0,05 MPa, 0,1 MPa |
| `len_damp` | Percurso de amortecimento | 10 mm |
| `GLeak` | Vazamento interno | 0 l/(min·bar) |

Saídas: posição x [mm], velocidade [m/s], aceleração [m/s²], força [N], força da mola [N] e a variável de animação.

**Equilíbrio de forças** (da referência; pressões **relativas**, porque a pressão atmosférica age igualmente nos dois lados e na haste):

```
p1·A1 − p2·A2 − m·a − F_F − F_W − F_E − F_S = 0
A1 = π·d_P²/4 ;  A2 = π·(d_P² − d_R²)/4  (com haste dos dois lados, as duas áreas são anulares)
dv/dt = a ;  dx/dt = v
```

- `m = m_cyl + m_ext`.
- **Gravidade** (da referência): `F_W = m·g·sin(α)`. A rotação do símbolo no desenho **não** altera α.
- **Força do usuário** F_E: positiva se opõe ao avanço. Constante (`F_extern_const`) ou perfil linear por partes em função de x, um para o avanço e outro para o retorno (o sentido vem do sinal de v; parado, usa o último sentido).
- **Mola** (Modelo proposto a partir dos parâmetros): pressão equivalente `p_s(x) = ps_min + (ps_max − ps_min)·x/x_max`. Mola na câmara da haste empurra para recolher: `F_S = p_s(x)·A1`. Mola na câmara do êmbolo empurra para avançar: `F_S = −p_s(x_max − x)·A2`, com o argumento medido a partir do fim de curso que comprime a mola.
- **Atrito** F_F (da referência: atrito estático, de Coulomb e viscoso do êmbolo, mais atrito estático e de deslizamento da carga, o que permite simular o efeito de aderência e deslizamento):

```
carga externa:  F_B,ext = µ_B · m_ext · g · cos(α)    (estático)
                F_C,ext = µ_C · m_ext · g · cos(α)    (deslizamento)

êmbolo pneumático (Modelo proposto a partir dos parâmetros):
    φ = max(p1_rel, p2_rel, 0,1·dp_ref) / dp_ref        fator de pressão das vedações
    F_S,cil = F_stat · φ                                 arranque
    F_C,cil = F_stat · φ                                 Coulomb
    c_v     = (F_ref − F_stat) / v_ref · φ               viscoso

deslizando (|v| > 0):  F_F = sinal(v)·(F_C,cil + F_C,ext) + c_v·v
parado: adere enquanto |força motriz| ≤ F_S,cil + F_B,ext ; senão começa a deslizar
```

- Aderência e deslizamento são tratados como estados discretos com eventos (18.2): entra em aderência quando |v| < `v_crit` e a força motriz não vence o atrito estático; sai quando vence.
- `auto_friction` e `auto_mass` ligados (padrão): a referência calcula atrito e massa a partir das dimensões por regra não documentada. Modelo proposto: escalar `F_stat`, `F_ref` linearmente com d_piston/20 mm e `m_cyl` com (d_piston/20 mm)² · (x_max + 50 mm)/250 mm, preservando os padrões no cilindro padrão.
- **Amortecimento de fim de curso** (a referência usa um modelo simplificado; detalhes são Modelo proposto): nos últimos `len_damp` antes de um fim de curso com amortecimento, a vazão que sai da câmara sendo esvaziada passa por uma restrição adicional com C multiplicado por κ (κ = 0,1 no amortecimento fixo; no ajustável, κ = nível/100 ajustado pelo usuário). Uma retenção em paralelo deixa o ar entrar livremente no movimento oposto.
- **Batentes**: x fica em [0, x_max]. Ao atingir um batente com a força líquida empurrando contra ele, v = 0 e a = 0 (choque inelástico, sem rebote). Sai do batente quando a força líquida aponta para fora. Chegar a um batente é evento de mudança de estado (8.1).
- **Vazamento interno** (da referência): `ṁ_L = G_L · (p1 − p2)`, com `G_L [kg/(s·Pa)] = GLeak [l/(min·bar)] · 2,155·10⁻¹⁰` (vazão normal convertida). Falhas "vazamento A" e "vazamento B" usam a mesma lei da câmara para a atmosfera, com o valor de falha (padrão 1 l/(min·bar)); "atrito elevado" soma o atrito viscoso de falha (padrão 10 000 N·s/m).
- **Vazões nos conectores** (da referência, pressões absolutas):

```
ṁ1 =  p1·A1/(R·T0) · v + ṁ_L
ṁ2 = −p2·A2/(R·T0) · v − ṁ_L
```

- A posição x alimenta a régua de distância, sensores de proximidade e chaves de fim de curso por rótulo (10.3).
- Variantes do Anexo A (cilindro de múltiplas posições, cilindro telescópico de dois estágios, atuadores lineares com acoplamento magnético) são combinações de câmaras e massas com as mesmas equações.

### 14.11 Atuadores rotativos pneumáticos

Motor pneumático e atuador semi-rotativo usam o mesmo modelo; o semi-rotativo tem faixa angular com batentes. Da referência:

```
M_PV − M_ext − f·ω − I·dω/dt = 0
M_PV = V/(2π) · (p1 − p2)
ṁ_L  = G_L · (p1 − p2)
ṁ1   = 0,5 · V · p1 / (2π · R · T0) · ω + ṁ_L
ṁ2   = −ṁ1
```

- V: volume de deslocamento por rotação [m³]; f: atrito viscoso [N·m·s/rad]; I: momento de inércia [kg·m²]; M_ext: torque externo [N·m]; ω em rad/s, mostrado em 1/min.
- Padrões do motor pneumático: M_ext 0, V 0,1 l, f 3 N·m·s/rad, I 0,0001 kg·m².
- Semi-rotativo: ângulo máximo (padrão 180°), posição inicial e posições de sensores; batentes com a mesma lógica de 14.10.

### 14.12 Vácuo

**Gerador de vácuo (ejetor)**: parâmetros vácuo máximo (padrão −0,85 bar), pressão de operação para o vácuo máximo (5 bar), consumo de ar a 600 kPa (11,6 l/min), vazão máxima de sucção (6 l/min). O ar comprimido passa de 1 para 3 e gera vácuo no conector 1v; sem ar em 1 não há sucção.

Modelo proposto:

```
consumo: elemento ISO 6358 de 1 para 3 com C tal que q(0,6 MPa rel) = 11,6 l/min
         (crítico: C = 11,6 / (46,405 · 7 · 1,1845) = 0,0301 l/(s·bar))
ε = clamp(p1_rel / p_operação, 0, 1)
p_lim = p_atm + ε · vácuo_máximo                  (vácuo máximo negativo)
q_sucção = ε · q_s,max · clamp((p_v − p_lim) / (p_atm − p_lim), 0, 1)   de 1v para 3
```

**Ventosa**: posição (0 levantada, 1 apoiada no objeto; clique alterna durante a simulação), diâmetro D (20 mm), carga m (0,1 kg), fator de segurança S (1), vazamento q_L (0 l/min). Apoiada, a força de retenção é `F = (p_atm − p_v)·π·D²/4`; a carga fica presa se `F ≥ S·m·g`. Modelo proposto para o vazamento: entrada de ar `q_L · √((p_atm − p_v)/p_atm)`. Levantada, o conector fica aberto para a atmosfera.

**Chave de vácuo, válvula de eficiência e atuador de vácuo**: comparadores de pressão e válvulas da 14.6 com os parâmetros do Anexo A.

### 14.13 Músculo pneumático

Tipos: família A e família B, com diâmetros nominais de 10, 20 e 40 mm; parâmetro de comprimento nominal L0. Comportamento descrito pela referência: só aplica tração; a força útil é máxima no início da contração e cai a zero de forma quase linear com o curso; a contração máxima é de cerca de 25 % de L0; tração externa permite pré-tensão de até 5 %; força e curso dependem da pressão.

Modelo proposto:

```
h = contração (positiva encurtando), −0,05·L0 ≤ h ≤ 0,25·L0
h_max(p) = 0,25 · L0 · clamp(p_rel / 0,6 MPa, 0, 1)
F(p, h) = F_max(p) · (1 − h / h_max(p))       (F ≥ 0, nula se h ≥ h_max)
F_max(p) = F_6bar · p_rel / 0,6 MPa
F_6bar = 630 N (10 mm), 1500 N (20 mm), 6000 N (40 mm)   valores típicos de catálogo
volume interno V(h) = (π·D²/4) · L0 · (1 + 1,5 · h / (0,25·L0))
```

As variantes com cilindros associados combinam este modelo com 14.10.

### 14.14 Válvulas especiais e grupos

| Componente | Parâmetros e padrões | Modelo |
|---|---|---|
| Escape rápido | q_nN 1→2 300 l/min, q_nN 2→3 550 l/min | Membrana `s = clamp((p1 − p2)/0,005 MPa, −1, 1)` (Modelo proposto); caminho 1→2 com `C12·max(s, 0)`, escape 2→3 com `C23·max(−s, 0)` |
| Temporizador pneumático NF e NA | tempo de retardo 3 s (0,1 a 100), q_nN 50 | Sinal em 12 com pressão ≥ 0,2 MPa relativa inicia a contagem; ao fim, a válvula 3/2 comuta; sem sinal, volta e o retardo se reinicia em até 200 ms (da referência). Saídas: tempo restante e posição |
| Válvula de retardo (grupo) | estrangulador nível 100 % e q_nN 10, reservatório 0,01 l, válvula q_nN 50 | Montagem física: válvula 3/2 pilotada por um reservatório que enche por uma reguladora unidirecional; o retardo resulta da física |
| Contador pneumático | contagem 3 (0 a 9999), q_nN 60 | Conta para trás a cada borda de subida de pressão em 12 (limiar 0,2 MPa, histerese 0,05 MPa, Modelo proposto); em zero libera o sinal de saída até ser reposto pelo conector 10 ou por clique |
| Válvula de sequência | pressão de acionamento 3 bar, q_nN 100 | Parte de pressão (14.6) que pilota uma válvula 3/2; saídas de animação das duas partes |
| Bloco bimanual | | Saída só se as duas entradas forem pressurizadas com diferença de tempo ≤ 0,5 s e mantidas (Modelo proposto, prática usual da função bimanual) |
| Amplificador de baixa pressão | | Válvula 3/2 com piloto de grande área (Modelo proposto: 25 cm², comuta a partir de cerca de 0,008 MPa) |
| Módulos passo a passo e sequenciador compacto | | Cadeia de memórias (válvulas de impulso) com portas E e OU internas conforme o desenho do módulo (Modelo proposto) |
| Alternadora e simultaneidade triplas | | Combinação de três elementos de 14.6 |

### 14.15 Válvulas proporcionais pneumáticas

**Válvula direcional proporcional 5/3**: q_nN 773 l/min. Sinal de comando de 0 a 10 V; em 5 V a posição central fecha todas as bordas (da referência). Posição normalizada do carretel `x = clamp((U − 5)/5, −1, 1)`; cada borda tem `C = |x|·C_max` no lado correspondente (1→2 e 4→5 para x > 0, 1→4 e 2→3 para x < 0, conforme o símbolo). A referência cita tempo de atuação típico de 5 ms e histerese abaixo de 0,3 %. Modelo proposto: atraso de primeira ordem com constante de tempo de 2 ms entre U e x.

**Regulador de pressão proporcional**: q_nN 850 l/min; característica linear `p_set(U)` de (0 V, 0 bar) a (10 V, 6 bar), ajustável; faixa de regulagem 0,15 bar. Modelo: `s = clamp((p_set − p2)/dp, −1, 1)`; s > 0 abre alimentação 1→2, s < 0 abre escape 2→3.

### 14.16 Sensores e instrumentos pneumáticos

| Componente | Parâmetros | Comportamento |
|---|---|---|
| Manômetro, manômetro diferencial | | Mostra p_rel (ou p1 − p2) no ponteiro animado; vazão zero |
| Indicador de pressão | | Indicador óptico; acende com p_rel ≥ 0,1 MPa (Modelo proposto) |
| Medidor de vazão | | Mostra a vazão que o atravessa; elemento ideal (sem perda) |
| Pressostato e conversor pneumático-elétrico | pressão de comutação 0,3 MPa (−2 a 2), histerese 0 | Usa P1, P2 ou P1 − P2. Liga com Δp ≥ p_s, desliga com Δp < p_s − histerese. Contatos por rótulo (10.1) |
| Sensor de pressão analógico | p_min 0, p_max 1 MPa, U em p_min 0 V, U em p_max 10 V | `U = U1 + (U2 − U1)·clamp((p − p_min)/(p_max − p_min), 0, 1)` |
| Medidor de vazão analógico | faixa 0 a 1000 l/min, 0 a 10 V, sentido "ignorar" ou "considerar", q_nN interna 2000 | Mesma lei linear; "ignorar" usa \|q\| |
| Sensores com display e saídas comutadas | função limiar ou janela, saída NA ou NF, PNP ou NPN | Comparador com histerese; saída elétrica como em 16.5 |

---

## 15. Física hidráulica

### 15.1 Hipóteses gerais

**OBRIGATÓRIO**:

- Óleo mineral com densidade 870 kg/m³ para converter resistências (da referência; o arquivo de página guarda 865 kg/m³ a 40 °C e a 100 °C).
- Viscosidade cinemática constante de 22 mm²/s nas leis de resistência (da referência). As propriedades do fluido da página (22 mm²/s a 40 °C, 4,4 mm²/s a 100 °C, temperatura inicial 20 °C) entram no modelo físico de tubo (15.10).
- Módulo de compressibilidade equivalente E' constante, que reúne óleo, ar dissolvido e elasticidade das paredes. A ajuda cita 1,4·10⁹ Pa; o arquivo de página guarda 1,8·10⁹ Pa. Ler da página, com 1,4·10⁹ Pa nos testes (21.3).
- Temperatura constante de 20 °C; não há aquecimento por perdas (aquecedor e resfriador são elementos de passagem).
- Cavitação não é simulada; a pressão relativa não desce abaixo da pressão de vapor de −0,999·10⁵ Pa (15.3).
- Inércia do óleo nas linhas é desprezada; linhas ideais por padrão.
- Vazão volumétrica q [m³/s], positiva entrando no componente; tela em l/min. Forças de cilindros e torques usam pressões relativas.
- Tanque: pressão relativa zero e capacidade infinita. Todos os símbolos de tanque representam o mesmo tanque.

Conversões de unidades usadas em toda a seção:

| Grandeza | Unidade de tela | Fator para SI |
|---|---|---|
| Resistência hidráulica R_H | bar·min²/l² | × 3,6·10¹⁴ Pa·s²/m⁶ |
| Resistência (texto antigo da ajuda) | MPa/(l/min)² | 1 MPa/(l/min)² = 10 bar·min²/l² |
| Vazamento laminar G | l/(min·bar) | × 1,6667·10⁻¹⁰ m³/(s·Pa) |
| Deslocamento | cm³ ou l por rotação | × 10⁻⁶ ou × 10⁻³ m³ |

### 15.2 Leis de resistência

**Turbulenta (orifício)**, da referência:

```
q = α_D · A · √(2·Δp/ρ)         reunindo as constantes:  q = k · √Δp
Δp = R_H · q²                   R_H = Δp_n / q_n²       k = 1/√R_H
```

- Sinal: `q = sinal(Δp) · √(|Δp| / R_H)`.
- O usuário define R_H diretamente ou clicando um ponto (q_n, Δp_n) no gráfico Δp × q da janela de propriedades. A parábola tem vértice na origem, então um ponto define a curva. Os parâmetros `tq` e `tp` (20 l/min e 2 MPa) são só a escala do gráfico.
- Abertura ajustável (estranguladores com nível L): `k = L · k_max / 100` (da referência).
- Regularização (Modelo proposto): para |Δp| < Δp_lam = 1000 Pa, usar `q = Δp / √(R_H · Δp_lam)`, contínua com a raiz em Δp_lam.

**Laminar**, da referência (usada em vazamentos):

```
tubo: q = π·r⁴ / (8·η·l) · Δp       fenda: q = b·h³ / (12·η·l) · Δp
geral: q = k · Δp / η               vazamentos: q_L = G · Δp
```

**Número de Reynolds**: `Re = w·D_H/ν`, `D_H = 4·A/U` (perímetro molhado U; para tubo circular D_H = d; para fenda D_H ≈ 2·h). Escoamento laminar abaixo de Re ≈ 2300.

**Válvulas contínuas** (da referência):

```
borda retangular: q = B · x · √Δp          borda triangular: q = B · x² · √Δp
B = π · d · α_D · √(2/ρ)
```

- x é o curso normalizado (0 a 1) da borda de comando. B é informado como resistência hidráulica da borda totalmente aberta: `B = 1/√R_H`.
- Além da forma da borda, o modelo considera vazamento laminar por borda e sobreposição (15.12).

### 15.3 Nó hidráulico, compressibilidade e pressão de vapor

Da referência:

```
dp/dt = (E' / V) · Σ q_entrando          V = 10⁻⁴ m³ (0,1 l) por nó
```

- Teste (21.3): q = 0,1 l/min = 1,6667·10⁻⁶ m³/s entrando num nó fechado: `dp/dt = 1,4·10⁹ · 1,6667·10⁻⁶ / 10⁻⁴ = 2,3333·10⁷ Pa/s`; 6 MPa em 0,257 s.
- Câmaras de cilindro: volume `V_nó + A·x` como em 14.3 (Modelo proposto), com `dp/dt = (E'/V) · (Σq − dV/dt)`.
- **Pressão de vapor** (Modelo proposto): a pressão relativa não pode cair abaixo de p_vap = −0,999·10⁵ Pa. Implementar como módulo efetivo `E_ef = E' · clamp((p − p_vap)/Δp_c, 10⁻⁶, 1)` com Δp_c = 0,05 MPa: perto de p_vap o nó fica "macio" e absorve volume sem a pressão cair mais, o que imita a liberação de gás. A bomba com sucção bloqueada perde vazão por esse mecanismo.

### 15.4 Bombas e grupos de acionamento

| Componente | Parâmetros e padrões | Modelo |
|---|---|---|
| Grupo de acionamento | bomba: rotação 1450 1/min, deslocamento 1,6 cm³, vazamento 0,002 l/(min·bar); válvula de alívio interna: abertura 6 MPa, faixa 1 MPa, R_H 0,1 bar·min²/l² | `q_bomba = n·V_d − G·p_P` (vazamento laminar para o tanque); a válvula de alívio interna (15.7) liga P ao tanque. Dois conectores de tanque. Saídas: pressão e vazão da bomba |
| Grupo simplificado | vazão 2 l/min (0 a 500), pressão máxima 6 MPa, vazamento 0 | `q = q0 · clamp((p_max − p)/Δp_r, 0, 1) − G·p`, com Δp_r = 0,5 % de p_max (Modelo proposto); tanque interno |
| Bomba de deslocamento fixo | rotação 1320 1/min, 1,6 cm³, pressão máxima 6 MPa, vazamento 0 | Vazão `n·V_d` constante até perto de p_max, depois a mesma redução do grupo simplificado. Só entrega vazão se o óleo volta pela sucção (a pressão da sucção cai a p_vap se bloqueada). Exceder p_max não danifica a bomba |
| Bomba de deslocamento variável | idem, mais taxa de vazão 0 a 100 % (controle deslizante) | `q = n·V_d·taxa` |
| Bomba proporcional | modo controle de taxa ou de rotação; faixas inicial e final de taxa (0 a 1) e de rotação (0 a 1320 1/min); p_max 6 MPa | Entrada de tensão de 0 a 10 V (Modelo proposto) mapeada linearmente na taxa ou na rotação |
| Bomba de palhetas variável pilotada | | Compensada por pressão: vazão cai linearmente numa faixa abaixo da pressão de ajuste (Modelo proposto) |
| Bombas com load sensing e grupos com bomba LS e bomba fixa | | Pressão de saída = pressão de carga sinalizada + diferencial do regulador (Modelo proposto: 1,5 MPa) |
| Bomba-motor reversível com dreno externo | | Quatro quadrantes: `q = n·V_d·taxa`, torque `V_d/(2π)·Δp`, vazamento para o dreno |
| Intensificador de pressão, bomba de pistão pneumática | relação de áreas | `p_saída = p_entrada · A_entrada / A_saída` em regime, com as equações de cilindro (15.13) |

### 15.5 Tanque e acumulador hidráulico

**Acumulador** (da referência): reservatório com gás nitrogênio e separador. Internamente é um volume de gás, onde a pressão se forma, e um estrangulador laminar de baixa resistência por onde o óleo entra. O óleo só entra quando a pressão do fluido passa da pré-carga.

```
p0 · V0ⁿ = p1 · V1ⁿ          (pressões absolutas)
V1 = V0 − V_óleo
```

- Parâmetros: volume V0 0,32 l (0,01 a 100), pré-carga p0 1 MPa relativa (0 a 40), expoente politrópico n 1,4 (0,5 a 3). n = 1 é isotérmico (troca de calor completa); n = 1,4 é adiabático; a referência calcula com 1,4.
- Estrangulador de entrada (Modelo proposto): laminar com G = 10 l/(min·bar).
- Saídas: pressão e volume de óleo.
- Acumulador de diafragma com bloco de segurança: acumulador mais válvula de bloqueio, válvula de alívio e dreno (Anexo A).

### 15.6 Válvulas de seção constante

| Componente | Padrões | Notas |
|---|---|---|
| Estrangulamento, placa de orifício | R_H 0,19 bar·min²/l² | Fixos |
| Válvula de controle de fluxo (estrangulador ajustável) | nível 100 %, R_H 0,19 | `k = L·k_max/100` |
| Placa de orifício variável | | Idem |
| Reguladora de fluxo unidirecional | | Estrangulador em paralelo com retenção |
| Válvula de fechamento | | Aberta ou fechada por clique |
| Mangueira com engate rápido | R_H 0,1 | Símbolos de 600, 1500 e 3000 mm |
| Filtro, resfriador, aquecedor, distribuidores | | Passagem ideal (Modelo proposto) |

Falha "componente entupido" em linhas: resistência de falha (padrão 38,4 bar·min²/l²).

### 15.7 Válvulas dependentes de pressão

Mesma lei de 14.6 com k no lugar de C (da referência): `x = clamp((Δp_controle − p0)/dpEnd, 0, 1)`, `k = x·k_max`, k_max = 1/√R_H da válvula totalmente aberta.

| Componente | Δp de controle | Padrões |
|---|---|---|
| Retenção sem mola | p_entrada − p_saída | R_H 0,09; Modelo proposto p0 = 0, dpEnd 0,01 MPa |
| Retenção com mola | idem | p0 0,6 MPa, dpEnd 0,864 MPa (outra variante: 0,05 MPa), R_H 0,09 |
| Retenção pilotada para abrir | livre no sentido normal; no bloqueado abre com `p_X · ratio ≥ p_bloqueado` | ratio 3,3, R_H 0,093 |
| Retenção com piloto para fechar, retenção geminada desbloqueável | | Combinações das anteriores |
| Válvula de alívio | p_P − p_T | abertura 3 MPa, faixa 3,8 MPa, R_H 0,17 |
| Válvula de alívio bidirecional, anticavitação e golpe | | Duas válvulas de alívio em sentidos opostos, mais retenções de reposição |
| Regulador de pressão balanceado | | Alívio com pilotagem de referência |
| Redutora de pressão (2 vias) | `p0 − p_A` (fecha) | p0 1 MPa, faixa 0,2 MPa, R_H 0,1 |
| Regulador de pressão de 3 vias | alimentação como a redutora; escape A→T com `p_A − p0` | |
| Válvula de sequência | p_P (ou p_X externo) − p0 | abertura 3 MPa, faixa 0,7 MPa |
| Contrabalanço | `p_P − p_T + ratio·p_X − p0` | abertura 3 MPa, faixa 1 MPa, R_H 0,1, ratio 3, retenção R_H 0,1 |
| Compensadoras a montante, a jusante, de centro aberto LS | diferença entre tomadas de pressão contra a mola | conforme o Anexo A |
| Válvulas cartucho de abertura e de fechamento | | Assento com relação de áreas, comandado pelo piloto |

Falha "escala linear" (válvula de alívio): o valor nominal u é trocado por `y = slope_err·u + offset_err` (padrões 0,5 e 0 MPa).

Observação: com a faixa padrão de 3,8 MPa a válvula de alívio é "mole": com 2 l/min a pressão estabiliza cerca de 0,5 MPa acima da abertura. Isso é o comportamento esperado da referência com os padrões.

### 15.8 Válvulas de controle de fluxo

**Duas vias** (da referência): orifício de medição em série com um compensador de pressão a montante (que fecha). Balanço do compensador, desprezando forças de escoamento, inércia e atrito:

```
p2 · A = p3 · A + F_S    ⇔    p2 − p3 = F_S/A ≈ constante
p2 − p3 = R · q0²         ⇒    R = (p2 − p3) / q0²
```

- p2 e p3: pressões antes e depois do orifício de medição. A vazão fica constante enquanto a diferença total alcança pelo menos a da mola; abaixo disso o compensador fica todo aberto e a vazão cai.
- Parâmetros atuais: vazão nominal q0 1 l/min, pré-carga da mola p0 0,6 MPa (outra variante: 0,1 MPa, que é o valor citado na ajuda), faixa 0,05 MPa, R_H do compensador totalmente aberto 0,3.
- Modelo: orifício de medição com `R_m = p0 / q0²`; compensador entre P e o nó intermediário com `x = clamp((p0 − (p2 − p3))/dpEnd, 0, 1)` e `k = x·k_max`.
- Sentido inverso (Modelo proposto): compensador inativo (x = 1).
- Falha "compensador sem função": x = 1 sempre.

**Três vias** (da referência): o excesso vai para o tanque por um compensador que **abre**. A pressão de entrada segue a carga (`p1 = p2 + p0`), por isso várias válvulas de três vias em paralelo não funcionam (a de menor pressão de entrada define todas). Padrões: q0 1 l/min, p0 0,5 MPa, faixa 0,05, R_H 0,4. Modelo: orifício de medição A→B com `R_m = p0/q0²`; compensador A→C com `x = clamp(((p_A − p_B) − p0)/dpEnd, 0, 1)`.

**Divisora de fluxo** (da referência): divide a vazão de P igualmente entre as duas saídas usando dois orifícios de medição iguais e um compensador com duas bordas de controle; o carretel se move até p1 = p2 (pressões depois dos orifícios). Padrões: R_H das bordas 0,375, dos orifícios 0,537. Modelo proposto:

```
P → nó1 e P → nó2: orifícios R_or
nó1 → A: k_A = k_pc · clamp(0,5 + (p1 − p2)/(2·Δp_s), 0, 1)
nó2 → B: k_B = k_pc · clamp(0,5 + (p2 − p1)/(2·Δp_s), 0, 1)
Δp_s = 0,01 MPa
```

Divisora-combinadora funciona nos dois sentidos; a de sincronização acrescenta válvulas de compensação de fim de curso (Anexo A).

### 15.9 Válvulas pilotadas

**Alívio pilotada** (da referência): estágio principal entre P e T, orifício R entre P e a câmara D da mola do estágio principal, estágio piloto entre D e Y (ou T). Fechada, não há vazão em R, p_P = p_D e a mola fraca mantém o principal fechado. Quando p_D passa da pressão do piloto, uma pequena vazão sai pelo piloto, cai pressão em R, p_P fica maior que p_D e o principal abre ao vencer a mola. Serve para grandes vazões porque o aumento de p_P depende só da pequena vazão do piloto.

```
piloto:    x_p = clamp((p_D − p_Y − p0_pilot)/dpEnd_pilot, 0, 1)
principal: x_m = clamp((p_P − p_D − 0,05 MPa)/dp_m, 0, 1)      dp_m = 0,05 MPa (Modelo proposto)
```

- Parâmetros atuais: abertura do piloto 3,5 MPa, faixa 3,5 MPa, R_H do principal 0,08, R_H do piloto aberto 0,08, R_H do orifício 55 bar·min²/l², vazamento 0. A ajuda descreve uma versão anterior com orifício de 1 MPa/(l/min)² (10 bar·min²/l²) e piloto de 0,01 MPa/(l/min)²; o principal abre a 0,05 MPa nas duas versões.

**Redutora pilotada**: mesma estrutura, mas o estágio principal (entre P e A) **fecha** quando p_A − p_D passa de 0,05 MPa. Versões proporcionais: o ajuste do piloto vem de um sinal elétrico (15.12).

### 15.10 Linhas e mangueiras

Por padrão as linhas são ideais: mesma pressão em todas as conexões, sem perda, sem volume, sem massa de óleo (da referência). Para simular perda de carga usa-se mangueira (resistência) ou tubo com modelo físico. Componentes de tubo: comprimento L (1 m), diâmetro interno d (6,3 mm), rugosidade K (0 mm), R_H (0,08 bar·min²/l²), modelo (`model-type`):

| Valor | Modelo |
|---|---|
| 0 | Conexão ideal |
| 1 | Resistência simples R_H (padrão do tubo simples) |
| 2 | Físico: Hagen-Poiseuille no laminar, Blasius no turbulento liso, Colebrook-White no turbulento rugoso |

Modelo físico (equações clássicas; limites de transição são Modelo proposto):

```
A = π·d²/4 ;  w = q/A ;  Re = |w|·d/ν
Δp = λ · (L/d) · (ρ/2) · w·|w|
λ = 64/Re                                              Re < 2300  (equivale a Δp = 128·η·L·q/(π·d⁴))
λ = 0,3164 · Re^(−0,25)                                Re ≥ 4000 e K = 0
1/√λ = −2 · log10( K/(3,71·d) + 2,51/(Re·√λ) )         Re ≥ 4000 e K > 0 (iterar ou usar forma explícita)
interpolação linear de λ entre 2300 e 4000
```

- Viscosidade (RECOMENDADO): obter ν na temperatura do fluido da página pela equação de Walther a partir dos dois pontos (40 °C e 100 °C): `log10(log10(ν + 0,7)) = A − B·log10(T)`. Com os padrões, A = 9,3932 e B = 3,7107 (T em K), o que dá 53,3 mm²/s a 20 °C e 11,26 mm²/s a 60 °C (teste 21.9). Se a temperatura do fluido não for modelada, usar 22 mm²/s.
- Falha "componente entupido": resistência simples com o valor de falha.

### 15.11 Válvulas direcionais hidráulicas

Mesmo modelo de comutação de 14.7. A vazão de cada caminho aberto usa a lei turbulenta com a resistência `rT` (padrão 0,164 bar·min²/l²), que se refere a **uma** borda de comando (da referência). Pilotagem interna tomada de P nas válvulas 2/n, 3/n e 4/n e de A nas demais. Posições típicas de centro (fechado, flutuante, bypass) vêm dos caminhos desenhados na caixa central.

### 15.12 Válvulas contínuas (proporcionais e servo)

| Componente | Sinal | Padrões |
|---|---|---|
| Válvula de controle 4/3 com regulação de posição integrada | −10 a +10 V; 0 V = centro | borda retangular, sobreposição 0 %, R_H 1,4, vazamento 0,00026 l/(min·bar); histerese < 0,2 %, resposta < 12 ms de 0 a 100 % |
| Válvula proporcional 4/3 com amplificador de dois canais | −10 a +10 V | borda triangular, sobreposição 25 %, R_H 3,2, vazamento 0,001 |
| Estrangulador proporcional | 0 a 10 V pelo amplificador | borda triangular, sobreposição 0, R_H 0,1 |
| Alívio proporcional, alívio com piloto proporcional, redutoras proporcionais | corrente do amplificador | pressão de ajuste proporcional à corrente |
| Válvula manual proporcional 6/3, bloco de controle LS, prioritária LS | alavanca ou pilotagem | Anexo A |

Modelo (da referência na forma; detalhes de sobreposição são Modelo proposto):

```
x_c = posição comandada normalizada em [−1, 1] (U/10 V, ou corrente/corrente máxima)
dinâmica: x segue x_c por atraso de primeira ordem (τ = 4 ms para a válvula com regulação; 10 ms para as demais)
sobreposição o (fração de −0,5 a 0,5), abertura de cada borda com x assinado:
    bordas que abrem com x > 0 (P→A, B→T):  e = clamp(( x − o)/(1 − o), 0, 1)
    bordas que abrem com x < 0 (P→B, A→T):  e = clamp((−x − o)/(1 − o), 0, 1)
    o > 0: zona morta no centro ; o = 0: centro crítico ; o < 0: bordas já abertas no centro
vazão por borda: retangular q = B·e·√Δp ; triangular q = B·e²·√Δp (com sinal de Δp)
vazamento laminar por borda: q_L = G·Δp nas bordas fechadas
```

### 15.13 Cilindro hidráulico

Mesmas equações de 14.10 com vazões volumétricas (da referência):

```
p1·A1 − p2·A2 − m·a − F_F − F_W − F_E − F_S = 0       (pressões relativas)
q_L = k·(p1 − p2)
q1 =  A1·v + q_L
q2 = −A2·v − q_L
```

Padrões hidráulicos: êmbolo 16 mm, haste 10 mm (A1 = 2,01 cm², A2 = 1,23 cm²), curso 200 mm, massa 0,3 kg, mola em pressão equivalente 0,4 MPa em x = 0 e 1 MPa em x_max, amortecimento 10 mm, vazamento 0.

Atrito do êmbolo hidráulico (parâmetros da referência; forma de Stribeck é Modelo proposto coerente com a curva da ajuda):

```
F_F(v) = sinal(v) · [F_M + (F_B − F_M) · exp(−|v|/v_M)] + F_V · v
F_B = 65 N (arranque) ; F_M = 55 N (Coulomb) ; F_V = 215 N·s/m (viscoso) ; v_M = 0,01 m/s
```

Atrito da carga externa, gravidade, força do usuário, batentes e aderência como em 14.10. Falhas: vazamento interno (padrão 0,035 l/(min·bar)) e atrito elevado (viscoso de falha 10 000 N·s/m). Variantes: cilindros de dupla função, unidade de carga (simulador de carga), intensificador.

### 15.14 Motor hidráulico e atuador semi-rotativo

Da referência:

```
M_PV − M_ext − f·ω − I·dω/dt = 0
M_PV = V/(2π) · (p1 − p2)
q_L = k·(p1 − p2)
q1 = V/(2π) · ω + q_L ;   q2 = −q1
```

- Motor: deslocamento 0,008 l, atrito 0,0108 N·m·s/rad, inércia 0,0001 kg·m², vazamento 0,0126 l/(min·bar), torque externo 0. Saídas: rotação [1/min] e vazão.
- Semi-rotativo: deslocamento 0,1 l, ângulo máximo 180°, atrito 0,1, inércia 0,0001, posição inicial, quatro ângulos de sensores (x11, x12, x21, x22) e rótulos de dois sensores; batentes como em 14.10.

### 15.15 Sensores e instrumentos hidráulicos

Manômetro, manômetro diferencial, indicador de pressão, medidor de vazão, pressostato, termômetro, sensores analógicos de pressão e de vazão e pressostato eletrônico seguem 14.16 com unidades hidráulicas (sem conversão para vazão normal). O termômetro mostra a temperatura do fluido da página (constante sem modelo térmico).

---

## 16. Física elétrica e eletrônica

### 16.1 Rede elétrica

**OBRIGATÓRIO**:

- A rede é resolvida por **análise nodal modificada**: cada nó elétrico tem um potencial [V]; cada conector tem uma corrente [A], positiva entrando no componente.
- O símbolo de terra e as conexões "0 V" definem o potencial zero. Potenciais nomeados (24 V, 0 V, L1, L2, L3, N, PE, PEN e potenciais livres) são fontes ideais entre o nó e a terra comum. Dois potenciais de mesmo nome são o mesmo nó, inclusive em páginas diferentes (6.6).
- Uma fonte de tensão constante é uma fonte entre seus dois polos, sem ligação com a terra; várias podem ser postas em série. Potenciais não podem ser postos em série porque compartilham a terra (ligá-los em série é curto-circuito).
- Ramos sem caminho para a terra recebem uma condutância mínima para o sistema não ficar singular (Modelo proposto: 10⁻¹² S para a terra em cada nó flutuante).
- Curto-circuito entre fontes ideais é detectado na construção ou durante a simulação: o simulador avisa e para (8.8). Modelo proposto: cada fonte ideal tem resistência interna de 1 mΩ, e corrente acima de 1000 A por mais de 1 ms gera o aviso.
- Grandezas por conector mostradas na tela: potencial e corrente (letras de atalho em 8.7).

### 16.2 Fontes

| Componente | Parâmetros e padrões | Modelo |
|---|---|---|
| Fonte de tensão constante | tensão (controle deslizante em simulação) | Fonte ideal entre os polos |
| Fonte de corrente constante | corrente | Fonte ideal de corrente |
| Potencial, conexão 24 V, conexão 0 V | tensão | Fonte ideal para a terra |
| Alternador trifásico | frequência 50 Hz (0,01 a 1000), tensão de fase 7 V (0 a 400) | Três senos defasados de 120°: `u_k = √2·U·sin(2πft − (k−1)·2π/3)` (Modelo proposto: U é valor eficaz) |
| Fonte AC, condutores de fase L1, L2, L3, neutro, terra de proteção | tensão e frequência da rede | Idem, por fase |
| Fonte DC (a partir de AC), transformador DC/DC | tensões de entrada e saída | Saída regulada enquanto a entrada estiver presente (Modelo proposto: fonte ideal com resistência interna de 0,1 Ω) |
| Gerador de funções | tipo (retangular, senoidal, triangular, constante, perfil), frequência 1 Hz (0,01 a 100 000), amplitude 5 V (0 a 400), deslocamento 0 V, limites −400 e 400 V, perfil {t, u} com repetição | Ver abaixo |
| Gerador PWM | frequência 1 Hz, razão cíclica 50 %, amplitude 5 V | Precisa de alimentação DC; saída retangular com tempo ligado = razão · período |
| Placa de valores de ajuste | 8 valores W1 a W8 (−10 a 10 V), rampas R1 a R4 (0 a 10 s/V), tempo de troca 1 s, modo | Ver abaixo |

**Gerador de funções** (forma da referência; fórmulas são Modelo proposto):

```
senoidal:    u = y0 + A · sin(2π·f·t)
retangular:  u = y0 + A · sinal(sin(2π·f·t))           (razão cíclica 50 %)
triangular:  u = y0 + A · (2/π) · asin(sin(2π·f·t))
constante:   u = tensão constante configurada
perfil:      interpolação linear entre os pontos {t_i, u_i}; com "repetir", recomeça ao fim
resultado limitado a [U_min, U_max]
```

Frequência, amplitude e deslocamento podem ser mudados durante a simulação (diálogo de ajuste ao clicar no componente). Trocar o tipo de sinal exige parar a simulação. O gerador da biblioteca geral é limitado a −10 a +10 V.

**Placa de valores de ajuste** (da referência): requer alimentação de 24 V. Modos:

1. **Esperar o tempo de troca**: avança para o próximo valor de ajuste quando o tempo de troca expira.
2. **Avançar valores**: ao atingir o valor ativo, começa o próximo sem esperar.
3. **Controle externo**: o valor ativo é escolhido pelas entradas I1, I2, I3 (alto quando ≥ 15 V): índice = 1 + I1 + 2·I2 + 4·I3, ou seja W1 com tudo baixo, W2 com só I1, até W8 com as três altas. O tempo interno fica inativo.

A saída anda até o valor ativo com inclinação `1/R` [V/s] (R em s/V; R = 0 é salto). A rampa usada depende do sentido e do sinal (Modelo proposto da regra da referência): R1 subindo com saída ≥ 0, R2 descendo em direção a 0 com saída > 0, R3 descendo com saída ≤ 0, R4 subindo em direção a 0 com saída < 0.

### 16.3 Componentes passivos

| Componente | Parâmetros e padrões | Modelo |
|---|---|---|
| Resistor | R | `u = R·i` |
| Fio com modelo físico | modelo: ideal, resistência simples (R), condutor (L 0,5 m, seção 4,9087 mm², resistividade 0,0178 Ω·mm²/m) | Condutor: `R = ρ·L/a` (padrão 0,0018131 Ω). Falhas: interrompido, resistência errada, curto para a terra |
| Capacitor, capacitor polarizado | C 1 µF | `i = C·du/dt`. Polarizado: Modelo proposto, tensão reversa acima de 1 V marca o componente como danificado (aviso) |
| Indutor | L 100 mH, R 0 | `u = L·di/dt + R·i` |
| Potenciômetro, potenciômetro duplo | R total, posição do cursor 0 a 100 % (controle deslizante) | `R1 = s·R`, `R2 = (1 − s)·R` entre o cursor e as pontas |
| Resistor dependente da luz | intensidade 0 a 100 % (em simulação), R_min 183 Ω, R_max 34 324 Ω | Modelo proposto: interpolação logarítmica `R = R_max · (R_min/R_max)^(I/100)`. No grupo com lâmpada, I vem do brilho da lâmpada |
| Resistor dependente de temperatura (modelo linear) | R_ref 5208 Ω a T_ref 23 °C, coeficiente −0,007 1/K, capacidade térmica 0,01 J/K, condutância térmica 0,01 W/K | `R = R_ref·(1 + α·(T − T_ref))`; `C_th·dT/dt = u·i − G·(T − T_amb)` |
| Resistor NTC e PTC (modelo de Steinhart-Hart) | temperatura ambiente 22 °C (−40 a 140, em simulação); resistências de referência a −40, 0, 20 e 120 °C: 147 560, 15 040, 5855 e 187,9 Ω; constante de tempo térmica 15 s; fator de dissipação 0,0156 W/K | `1/T = a + b·ln R + c·(ln R)² + d·(ln R)³`, com os quatro coeficientes calculados pelos quatro pontos (sistema linear 4×4). Aquecimento próprio: `τ·G·dT/dt = u·i − G·(T − T_amb)` |
| Resistor dependente de tensão (VDR) | | Modelo proposto: `i = k·u·abs(u)^(α−1)` com α = 30 |
| Transformador | relação de espiras | Modelo proposto: transformador ideal com resistência de enrolamento e indutância de magnetização |
| Fusível | característica (definida pelo usuário, FF, F, M, T, TT), corrente nominal 5 A, tempo de disparo a 10·I_N 0,02 s, fator para disparo em 1 h 1,5, resistência 0,01 Ω | Ver abaixo |

**Fusível** (da referência): não dispara abaixo de I_N. A curva corrente × tempo é definida por dois pontos: disparo em t1 com 10·I_N constante, e disparo em exatamente 1 h com c1h·I_N constante. As características FF a TT escolhem um t1 médio automaticamente. Um fusível disparado pode ser reposto clicando nele durante a simulação; dispara de novo se a corrente não tiver diminuído.

Modelo proposto:

```
curva reta em escala log-log entre (10, t1) e (c1h, 3600 s):
    t(I) = 3600 · (I / (c1h·I_N))^β ,  β = ln(t1/3600) / ln(10/c1h)
dano acumulado: dD/dt = 1/t(|i|) para |i| > I_N, senão dD/dt = −D/60 s (resfriamento)
dispara quando D ≥ 1 (abre o circuito; saída "tripped")
t1 das características: FF 0,002 s ; F 0,005 s ; M 0,02 s ; T 0,1 s ; TT 0,3 s
```

Falhas: fusível queimado (aberto), mau contato (resistência de falha, padrão 750 Ω).

**Lâmpadas e sinalizadores**:

- Lâmpada da biblioteca geral: resistência 193,5 Ω, tensão mínima 5 V. Acende na cor escolhida quando |u| ≥ tensão mínima.
- Lâmpada universal: tensão nominal 12 V, potência nominal 5 W, modelo simples ou dependente da temperatura, relação R_fria:R_quente 0,1. `R_quente = U_N²/P_N`. Saídas: brilho, tensão, resistência, corrente, potência. Modelo proposto para o filamento: temperatura normalizada θ ∈ [0, 1,5] com `τ·dθ/dt = P/P_N − θ` (τ = 50 ms), `R = R_quente·(r + (1 − r)·min(θ, 1))`, brilho = min(θ, 1). Falhas: filamento queimado, curto, tensão errada, potência errada, mau contato (resistência em série de falha).
- Lâmpada de dois filamentos, sinalizador intermitente, sinalizador sonoro: mesma base; o sonoro toca som enquanto ativo.

### 16.4 Bobinas, relés e solenoides de válvula

**Modelo simples por limiar** (relé da biblioteca geral, relés com retardo, relé contador, solenoide de válvula):

- A bobina é um resistor R entre seus conectores (relé 550 Ω, solenoide de válvula 90 Ω).
- A bobina está **energizada** quando |u| ≥ tensão mínima `vMin` (padrão 20 V).
- Relé comum: atraca com atraso de ligação (padrão 10 ms, faixa 0,01 a 10 000 ms) e solta com atraso de desligamento (padrão 8 ms). O texto da ajuda diz que atraca e solta "imediatamente": esses atrasos curtos são o tempo de comutação mecânica.
- Relé com retardo na ligação: atraca depois do tempo de retardo (padrão 5 s, faixa 0 a 999 s) com a bobina energizada; solta imediatamente. Se a energia cai antes do fim, o tempo se reinicia.
- Relé com retardo no desligamento: atraca imediatamente; solta depois do retardo após a bobina perder energia.
- Relé contador: atraca depois de um número de pulsos (padrão 5, faixa 0 a 9999) entre A1 e A2. Tensão entre R1 e R2 (ou clique) repõe a contagem. Com contagem 0 funciona como contador simples e nunca atraca. Saída: contagem atual.
- Estados do relé (enumeração do Anexo A): desligado, esperando ligar, ligado, esperando desligar. Saída "tempo restante" nos relés temporizados.

**Modelo com dados nominais** (bobina de relé com tensão e potência nominais):

```
R_bobina = U_N² / P_N                      (padrão 24 V e 1,5 W, ou seja 384 Ω)
atraca quando |u| ≥ 70 % de U_N (tensão de atracação), com atraso de 10 ms
solta quando |u| ≤ 30 % de U_N (tensão de desligamento), com atraso de 8 ms
entre os dois limiares mantém o estado (histerese)
```

Falhas: bobina danificada (aberta), curto na bobina (resistência de falha), relé acionado permanentemente, relé não comuta, relé não desaciona o contato.

**Bobinas AC**: usar o valor eficaz da tensão numa janela de um período da rede (Modelo proposto: média móvel de |u|² em 20 ms) contra os limiares. Relé de impulso AC: cada energização alterna os contatos.

**Contatos**: ligados à bobina por rótulo (10.1). Contato fechador conduz com a bobina atracada; abridor conduz com ela solta; comutador alterna. Contatos com retardo (desenhados com marca de retardo) seguem o retardo do relé. Contato fechado: resistência de 1 mΩ (Modelo proposto); aberto: condutância 10⁻¹² S.

**Solenoide de válvula**: resistor R (90 Ω) e limiar vMin (20 V). Energizado, aplica a força de solenoide à válvula ligada por rótulo (14.7). **Solenoide proporcional com controle de posição**: R 128 Ω, vMin 20 V, corrente máxima 0,1 A; a posição do carretel da válvula acoplada é comandada pelo sinal (15.12).

**Componentes especiais**: relé de pisca alerta (comutação periódica com frequência 1,5 Hz, tempo ligado igual ao desligado; falhas sem função e frequência errada), relé de intervalo do limpador, limitador de corrente de partida (relé que, ao ligar, limita a corrente ao valor ajustado, padrão 2 A, durante o tempo ajustado), relé de proteção (segurança), injetor.

### 16.5 Chaves, sensores de proximidade e proteção

- **Chaves manuais** (botão pulsante, botão com detenção, botão de emergência, chave seletora de 3 posições, chave rotativa, chaves cruzada e em série, seccionadora): conduzem ou não conforme o estado; o clique na simulação aciona (8.5).
- **Chaves de fim de curso, de rolete, contatos reed**: acionadas pela régua de distância (10.3) ou por clique.
- **Chave com repique**: ao comutar, o contato abre e fecha entre `minNumOfBouncing` (2) e `maxNumOfBouncing` (5) vezes antes de assentar (Modelo proposto: número sorteado nessa faixa, intervalos aleatórios de 0,2 a 1 ms).
- **Sensores de proximidade** (magnético, indutivo, capacitivo, óptico): saída PNP ou NPN, função fechador ou abridor, estado manual, tempo de comutação 1 ms (10⁻⁵ a 10 s), tensão mínima 10 V, corrente em vazio 32 mA a 24 V. Modelo proposto: sensor de três fios; com alimentação ≥ tensão mínima consome a corrente em vazio (resistor `24 V / 32 mA = 750 Ω` entre os polos de alimentação); ativo, a saída liga-se ao polo positivo (PNP) ou ao negativo (NPN) por uma resistência de 1 Ω. Ativação pela posição do êmbolo na régua de distância (10.3) ou por clique.
- **Pressostatos elétricos**: parte elétrica dos sensores de 14.16 e 15.15.
- **Termostatos** (fechador, abridor, dois estágios): comutam pela temperatura configurada, alterável em simulação.
- **Disjuntor** (da referência): disparo térmico (bimetálico) e eletromagnético; abre mesmo se mantido fechado manualmente. Característica B: disparo magnético com 3·I_N; C: 5·I_N. Corrente nominal 4 A, temperatura de disparo 80 °C, ponto de disparo térmico definido pelo usuário (padrão 2·I_N em 30 s). O símbolo mostra a chave aberta, mas ela é fechada automaticamente ao iniciar a simulação. Saídas: estado e temperatura. Modelo térmico proposto:

```
θ = T − T_amb ;  θ_disparo = T_disparo − T_amb
θ_N = θ_disparo / 1,13²                  (não dispara abaixo de 1,13·I_N)
τ = −t1 / ln(1 − θ_disparo / (θ_N · k1²))  com o ponto (k1·I_N, t1) do usuário
dθ/dt = (θ_N · (i/I_N)² − θ) / τ         dispara quando θ ≥ θ_disparo
```

- **Disjuntor de motor** (da referência): classe de disparo 10 A; térmico começa a atuar a partir de 1,2·I_N; magnético a partir de 7,2·I_N; sobrecarga em qualquer fase abre as três; religar é manual. Corrente nominal 0,5 A, temperatura de disparo 80 °C. Modelo térmico como acima com θ_N = θ_disparo/1,2² e τ tal que 1,5·I_N dispare em 120 s (Modelo proposto).
- **Relé de proteção do motor**: mesmo modelo térmico, aciona um contato por rótulo.
- **Dispositivo diferencial residual** (2 ou 4 condutores): corrente diferencial nominal 30 mA, frequência da rede 50 Hz. Dispara quando o valor eficaz de `Σ i` dos condutores ativos passa de I_Δn (Modelo proposto: 50 % a 100 % de I_Δn, usar 100 %). Falhas: não dispara, sempre dispara. O componente "pessoa" é uma resistência do corpo entre um ponto e o terra (Modelo proposto: 1000 Ω) para demonstrar o diferencial.

### 16.6 Semicondutores

| Componente | Parâmetros (padrões do Anexo A) | Modelo |
|---|---|---|
| Diodo | potência máxima 1000 W, tensão de referência 0,7 V a 12,6 mA, resistência série 0,0341512 Ω, corrente de saturação 7,02767·10⁻⁹ A | Shockley com resistência série (abaixo) |
| Diodo de uso geral (tipo 1N4007), LEDs vermelho, verde, azul, bicolor | parâmetros próprios | Idem; LED com brilho proporcional à corrente (Modelo proposto: brilho total em 20 mA) |
| Diodo Zener | tensão Zener | Shockley no sentido direto; ruptura reversa em U_Z com resistência dinâmica pequena |
| Transistores bipolares NPN e PNP (genéricos e tipos comerciais) | ganho direto 120, ganho reverso 1, corrente de saturação 8,81·10⁻¹⁴ A, tensão de Early 64 V | Modelo de transporte de Ebers-Moll com efeito Early (abaixo) |
| JFET canal N e P, MOSFET canal N e P | parâmetros do Anexo A | Modelo quadrático clássico (nível 1) |
| Tiristor, triac, diac, transistor de unijunção, opto-tiristor, opto-triac | | Modelos de chaveamento (abaixo) |
| Fotodiodo, fotodiodo com lâmpada | | Fonte de corrente proporcional à luz em paralelo com diodo |

**Diodo** (Modelo proposto coerente com os parâmetros):

```
u = u_d + R·i
i = I_s · (exp(u_d / (n·V_T)) − 1)
n·V_T = (U_ref − R·I_ref) / ln(I_ref/I_s + 1)       (com os padrões: 0,048585 V)
```

- Potência `u·i` acima da máxima marca o diodo como danificado (saída "broken", circuito aberto, aviso).
- Para estabilidade numérica, linearizar a exponencial acima de u_d = 1,5 V (continuação reta com a mesma derivada).

**Transistor bipolar** (equações clássicas do modelo de transporte):

```
NPN: I_C = I_S·(e^(V_BE/V_T) − e^(V_BC/V_T))·(1 − V_BC/V_AF) − (I_S/B_R)·(e^(V_BC/V_T) − 1)
     I_B = (I_S/B_F)·(e^(V_BE/V_T) − 1) + (I_S/B_R)·(e^(V_BC/V_T) − 1)
PNP: mesmas equações com tensões e correntes de sinal trocado
V_T = 25,85 mV a 20 °C
```

O tutorial da referência usa o transistor como chave: conduz entre coletor e emissor a partir de cerca de 0,7 V entre base e emissor.

**Tiristor e triac** (Modelo proposto): bloqueado até a corrente de gatilho passar de I_GT (10 mA) com tensão anodo-catodo positiva; então conduz como diodo até a corrente cair abaixo da corrente de manutenção (5 mA). Triac: igual nos dois sentidos. Diac: bloqueia até |u| atingir a tensão de disparo (32 V), depois cai para 5 V enquanto a corrente passar de 5 mA.

### 16.7 Amplificador operacional

Da referência: a saída amplifica a tensão diferencial de entrada `U_in = U_n − U_p` pelo ganho em malha aberta V0 com inversão: `U_out = −V0·U_in` no modelo linear ideal. Há tensão de offset; a saída é limitada pela alimentação e por limites de controle; entradas de alta resistência e saída de baixa resistência. No modelo **não linear** (padrão) a saída se aproxima do limite sem mudança brusca de inclinação. A relação temporal entre entrada e saída é dada pela **taxa de variação** (slew rate) da saída.

| Parâmetro | Página de ajuda (símbolo completo) | Metadados (classe simplificada) |
|---|---|---|
| Ganho em malha aberta | 200 000 | 10 000 |
| Resistência de entrada | 6,3 MΩ | 1 MΩ |
| Resistência de saída | 10 Ω | 100 Ω |
| Alimentação máxima e mínima | +15 V e −15 V | +12 V e −12 V |
| Limite de controle máximo e mínimo | 92 % e 83 % da alimentação | idem |
| Offset | 0 V | |
| Taxa de variação | 0,5 V/µs | constante de tempo 0,1 ms |

Usar os padrões de cada classe do Anexo A. Modelo proposto:

```
U_max = 0,92 · US_p ;  U_min = 0,83 · US_n       (US_n negativo)
U_meio = (U_max + U_min)/2 ;  U_meia = (U_max − U_min)/2
alvo = V0 · (U_p − U_n + U_offset)
linear:      U_int = clamp(alvo, U_min, U_max)
não linear:  U_int = U_meio + U_meia · tanh((alvo − U_meio) / U_meia)
dinâmica:    dU_o/dt = clamp((U_int − U_o)/T, −SR, +SR)
saída:       fonte U_o atrás de R_out ; entradas: R_in entre in_p e in_n
```

Na versão sem pinos de alimentação, US_p e US_n são parâmetros do diálogo.

### 16.8 Instrumentos elétricos

| Instrumento | Modelo |
|---|---|
| Voltímetro | Resistência interna ajustável entre os terminais (a medição carrega o circuito). Opção de valor eficaz verdadeiro: média quadrática numa janela deslizante de um período do sinal (Modelo proposto: janela de 1 s, ou do período detectado) |
| Amperímetro | Resistência interna pequena em série (Modelo proposto 1 mΩ); opção de valor eficaz |
| Ohmímetro | Aplica pequena corrente de teste e mostra u/i (Modelo proposto: fonte de 1 mA; mostra "∞" acima de 100 MΩ). Só faz sentido em circuito sem alimentação |
| Wattímetro (2, 3 e 4 condutores) | Potência ativa média `P = ⟨u·i⟩` numa janela de um período |
| Medidor de fator de potência | `cos φ = P / (U_ef · I_ef)` |
| Medidor de energia trifásico | Integral da potência ativa total |
| Cronômetro | Mede o tempo entre sinais de início e de parada |
| Osciloscópio | Ver 9.4 |
| Transmissor de posição, régua potenciométrica | Tensão proporcional à posição do cilindro: cilindro recolhido 0 V, avançado 10 V (ajustáveis de −10 a 10 V), alimentação mínima 13 V, resistência 100 Ω |
| Conversor de sinal | Converte faixas de sinal (tensão em corrente ou entre faixas) linearmente |

### 16.9 Máquinas elétricas e estimativa de parâmetros

**Princípio** (da referência): uma simulação correta precisa dos valores internos da máquina (resistências e indutâncias de estator e rotor, pares de polos, rotação em vazio), mas o usuário só conhece os dados de placa (potência mecânica e rotação na tensão, corrente e frequência nominais). A aplicação estima os valores internos a partir dos dados de placa:

- Em máquinas DC o cálculo é direto; a rotação em vazio é pedida para tornar a solução única.
- Em máquinas AC (assíncronas, de capacitor, síncronas) usa estimativas heurísticas e, em parte, simulações dinâmicas, buscando que os dados de placa sejam atingidos o melhor possível e que o desempenho nominal seja o **máximo** da máquina.
- A estimativa roda em segundo plano depois de cada mudança de parâmetro e só uma vez por mudança. A simulação só pode começar depois que ela termina (8.2).
- Se os dados não correspondem a uma máquina real, a aplicação ainda procura valores simuláveis; alguns dados podem não ser atingidos (a corrente é o grau de liberdade adicional mais usado). Se não houver solução aceitável, calcula uma máquina parecida que atenda aos dados mais importantes.
- Se a máquina não puder ser realizada fisicamente, o símbolo é marcado no desenho, aparece uma mensagem e os campos suspeitos ficam coloridos no diálogo de propriedades.
- Os valores internos estimados ficam armazenados no componente (parâmetros `k`, `R_a`, `B_m`, `C_m`, `J`, `L_af`, `R_f`, `R_s`, `R_r`, `L_ls`, `L_lr`, `L_ms` e outros, com `params-calculation` indicando o estado).

**Equação mecânica comum** (eixo, conector rotacional MR):

```
J · dω/dt = T_e − B_m·ω − C_m·sinal(ω) − τ_ext − τ_carga
```

`rpm_max` (30 000 ou 60 000 1/min) é o limite de rotação: Modelo proposto, acima dele o componente é marcado com aviso. O sentido de rotação (direita ou esquerda) inverte o sinal de T_e.

**Motor DC de ímã permanente** (estimativa confirmada numericamente com os padrões):

```
U = R_a·i + L_a·di/dt + k·ω ;   T_e = k·i
dados: U_N, i_N, P_N, n_N, relação n0/n_N, L_a ; fixos: C_m = 0,01 N·m, J = 0,001 kg·m²
ω_N = 2π·n_N/60 ;  ω0 = (n0/n_N)·ω_N
incógnitas k, R_a, B_m:
    (1) U_N = R_a·i_N + k·ω_N
    (2) P_N = (k·i_N − B_m·ω_N − C_m) · ω_N
    (3) vazio: U_N = R_a·i0 + k·ω0  com  k·i0 = B_m·ω0 + C_m
eliminando R_a e B_m por (1) e (2), resolver (3) em k por bisseção no intervalo (0, U_N/ω_N)
```

Teste (21.8): 220 V, 1,8 A, 0,3 kW, 2000 1/min, n0/n_N = 1,1 → k = 0,937941 V·s/rad, R_a = 13,0878 Ω, B_m = 0,00117408 N·m·s/rad.

**Motor DC de excitação independente e motor shunt**: campo `U_f = R_f·i_f + L_f·di_f/dt`, `k = L_af·i_f`. `R_f = U_f,N / i_f,N` (padrão 220 V / 0,3 A = 733,333 Ω) e `L_af = k / i_f,N` (padrão 3,12647 H), com k obtido como no ímã permanente. No shunt, campo e armadura recebem a mesma tensão. O motor de excitação independente pode ser ligado em série ou em paralelo pelos terminais (parâmetro de excitação).

**Motor DC série** (Modelo proposto): `i_f = i_a = i`, `T_e = L_af·i²`, `U = (R_a + R_f)·i + (L_a + L_f)·di/dt + L_af·i·ω`. Estimativa com R_a = R_f e as mesmas três condições (nominal, potência, vazio com n0/n_N, padrão 1,7).

**Motor universal** (Modelo proposto): motor série alimentado em AC ou DC; a relação `U_N,AC / U_N,DC` (padrão 1,643) informa quanto a tensão AC precisa ser maior para a mesma rotação, por causa da queda na indutância L. Dados: 0,2 kW, 3000 1/min, n0/n_N 1,5, 230 V, 3 A eficazes, 50 Hz.

**Motor assíncrono trifásico de gaiola** (dados: 0,25 kW, 1350 1/min, cos φ 0,78, 400 V entre linhas, 0,77 A de fase, 50 Hz, T0/T_N 1,35, T_B/T_N 1,58, ligação estrela ou triângulo). Modelo dinâmico: máquina de indução em coordenadas dq com R_s, R_r, L_ls, L_lr, L_ms e p pares de polos. Estimativa (Modelo proposto):

```
p = piso(60·f / n_N) ;  s_N = 1 − n_N·p/(60·f)
U_fase = U_linha (triângulo) ou U_linha/√3 (estrela)
circuito equivalente em regime: Z = R_s + jX_ls + (jX_m ∥ (R_r/s + jX_lr)), X = 2π·f·L
I_s = U_fase / Z ;  I_r = I_s · jX_m / (jX_m + R_r/s + jX_lr)
T(s) = 3·p·|I_r|²·R_r / (s·2π·f)
incógnitas R_s, R_r, X_ls = X_lr, X_m, B_m ; equações:
    P_N = T(s_N)·ω_N − B_m·ω_N² − C_m·ω_N ;  |I_s(s_N)| = I_N ;  cos φ(s_N) = cos φ_N
    T(1) = (T0/T_N)·T_N ;  máx_s T(s) = (T_B/T_N)·T_N
resolver por mínimos quadrados com restrição de positividade (Levenberg-Marquardt),
pesos maiores para potência, rotação e torques; a corrente é a primeira a ceder
```

O parâmetro interno `P` das máquinas AC no Anexo A é o **número de polos** (a classe bifásica o rotula assim, padrão 4, mínimo 2), portanto `P = 2·p`. Os valores internos gravados como padrão nas classes trifásicas não correspondem à placa padrão (a classe assíncrona guarda P = 2 com placa de 1350 1/min, o que exigiria P = 4): a reescrita deve sempre recalcular os valores internos a partir da placa e nunca usar os armazenados sem estimativa.

**Motor síncrono trifásico** (dados: 0,3 kW, 1500 1/min, cos φ 0,97, 400 V, 0,66 A, 50 Hz, tensão e corrente máximas do campo 150 V e 0,95 A, relação I_f nominal / I_f máxima 0,5): modelo dq com enrolamento de campo e amortecedores (R_kd, L_lkd, R_kq1, L_lkq1, R_kq2, L_lkq2). Pares de polos `p = arredondar(60·f/n_N)`. Estimativa por ajuste heurístico como no assíncrono (Modelo proposto).

**Motor de capacitor** (dados: 0,25 kW, 1400 1/min, 230 V, 1,86 A, 50 Hz; capacitor de partida 25 µF, de serviço 10 µF, rotação de desligamento do capacitor de partida 1000 1/min): máquina de indução bifásica com enrolamento auxiliar em série com os capacitores; uma chave centrífuga desliga o capacitor de partida acima da rotação configurada.

**Motor DC simples de 24 V** (biblioteca geral, motor de esteira): parâmetros rotação em vazio (75 1/min, faixa 10 a 20 000) e torque externo (0 a 20 N·m). Modelo proposto: `k = 24 V / ω0`, `R_a = 5 Ω`, sem indutância, J = 10⁻⁴ kg·m².

**Outros**: bancada de teste de motores (carga com grandeza controlada: torque passivo, torque ativo ou rotação imposta), solenoide linear (resistor de 20 Ω que aciona uma força), motor de partida com relé de engate, motores do limpador, alternador automotivo.

### 16.10 Controladores e blocos de regulação

**Regras comuns dos cartões de controle** (PID, controlador de estados, comparador, amplificadores proporcionais, placa de valores de ajuste): precisam de alimentação de 24 V nos terminais de alimentação; abaixo da tensão mínima (21,6 V nos controladores, 13 V no comparador, 20 V nos amplificadores) a saída fica em zero. Consumo: resistência entre os terminais de alimentação (padrão 100 Ω).

**Controlador PID** (da referência): faixa de saída −10 a 10 V ou 0 a 10 V; ganho proporcional 1 (0 a 1000), ganho integral 0 1/s (0 a 1000), ganho derivativo 0 ms (0 a 1000 ms), offset da variável manipulada de −7 a 7 V (faixa simétrica) ou 1,5 a 8,5 V (faixa positiva). Modelo (forma paralela; filtro e antissaturação são Modelo proposto):

```
e = w − x
y = y_offset + K_P·e + K_I·∫e dt + K_D·de/dt
derivada filtrada com constante de tempo 1 ms ; integral congelada enquanto y satura
y limitado à faixa escolhida ; saídas w, x, e, y para diagramas
```

**Controlador de estados** (da referência): adequado para posicionamento pneumático; usa posição, velocidade e aceleração do êmbolo; velocidade e aceleração são calculadas pela diferenciação da posição. Parâmetros: ganho de desvio K_x (0 a 10), amortecimento de velocidade K_v (0 a 100 ms), amortecimento de aceleração K_a (0 a 10 ms²), ganho total (0 a 1000), offset, faixa.

```
y = y_offset + ganho · (K_x·(w − x) − K_v·dx/dt − K_a·d²x/dt²)
derivadas com filtro de 1 ms (Modelo proposto)
```

**Comparador** (da referência): controlador de dois pontos com histerese; liga com a entrada acima de `valor nominal + histerese/2` e desliga abaixo de `valor nominal − histerese/2`. Padrões: valor nominal 5 V (−300 a 300), histerese 0 V, tensão mínima 13 V. A saída é um contato acoplado por rótulo.

**Amplificador proporcional de 1 e 2 canais** (da referência): transforma 0 a +10 V (2 canais: −10 a +10 V) na corrente de solenoide da válvula proporcional acoplada por rótulo; a corrente máxima se ajusta automaticamente à válvula acoplada; uma corrente de salto (0 a 25 % da máxima) compensa a sobreposição positiva. Modelo:

```
i = 0                                      se |u| < 0,05 V (Modelo proposto)
i = sinal(u) · (i_salto + (i_max − i_salto) · |u|/10 V)    caso contrário
```

**Elementos de regulação com alimentação por potenciais** (somador de três entradas, proporcional, integrador, derivativo, PT1, PT2, histerese, limitador, amplificador diferencial; versões de diagrama de blocos sem alimentação):

- A faixa de saída é dada pelos potenciais em A1 (positivo) e A2 (negativo) em relação à terra interna: o sinal de saída fica limitado ao menor dos dois módulos (exemplo da referência: A1 = +15 V e A2 = −10 V dão faixa de ±10 V), multiplicado pelo rendimento (padrão 0,9).
- Sem tensão mínima (padrão 1,5 V) em A1 e A2 não há sinal de saída. Se só um dos dois estiver ligado, o potencial dele passa para a saída.
- Equações:

| Elemento | Parâmetros e padrões | Equação |
|---|---|---|
| Proporcional | K_P | `y = K_P·u` |
| Integrador | K_I | `dy/dt = K_I·u` |
| Derivativo | K_D | `y = K_D·du/dt` (filtro de 1 ms, Modelo proposto) |
| PT1 | T 0,01 s (0,001 a 1), K_P 1 (0 a 10) | `T·dy/dt + y = K_P·u` |
| PT2 | T 0,01 s, K_P 1, amortecimento D 1 | `T²·d²y/dt² + 2·D·T·dy/dt + y = K_P·u` |
| Histerese | histerese h (0 a 10 V) | saída +15 V quando u > h, −15 V quando u < −h, mantém entre eles (dentro da faixa) |
| Limitador | modo: entrada −10..10 V para saída 0..10 V, entrada −10..10 V para saída −10..10 V, ou manual | mapeamento linear da faixa de entrada na de saída, com saturação |
| Somador | três entradas | `y = u1 + u2 + u3` |
| Amplificador diferencial | ganho | `y = ganho·(u_p − u_n)` |

---

## 17. Lógica digital, mecânica e acoplamentos

### 17.1 Componentes digitais com sinais elétricos

Da referência: os sinais de entrada e saída são **tensões**, e os conectores são elétricos, ligáveis a chaves, resistores e capacitores. Os padrões seguem circuitos integrados lógicos de 5 V:

- Entrada abaixo de 0,8 V é baixa; acima de 2,0 V é alta (ajustável por componente). Entre os dois limiares, Modelo proposto: mantém o último valor lido.
- Saída baixa 0 V, alta 5 V, ligada por resistência interna ajustável (padrões de 30 a 60 Ω conforme o componente), de modo que cargas resistivas derrubam a tensão.
- A saída sobe e desce por uma rampa de cerca de 20 ns. Modelo proposto: tratar a troca como evento discreto sem rampa; a rampa só importa para o osciloscópio em escalas muito curtas.
- Entradas não ligadas valem 0 V. Os pinos de alimentação não aparecem; a alimentação é suposta presente.
- O disparador Schmitt inversor tem limiares próprios (2,1 V e 2,4 V) e histerese entre eles.
- **Variação aleatória de atraso** (OBRIGATÓRIO onde há corrida): portas inversora, NÃO-E, NÃO-OU, OU exclusivo, disparador Schmitt e todos os flip-flops têm um parâmetro interno `T_var` sorteado a cada partida da simulação entre −25 e +25. Modelo proposto: variação percentual do tempo de troca da saída (20 ns · (1 + T_var/100)). Assim, corridas como soltar S e R de um flip-flop RS no mesmo instante, ou um oscilador em anel, terminam em estados que variam de uma partida para outra, como no circuito real. Se a troca for tratada como evento sem rampa, aplicar o atraso sorteado como evento de tempo.

Componentes: portas E, OU, NÃO-E, NÃO-OU, OU exclusivo e inversora (2 a 4 entradas); flip-flops RS (também com entradas invertidas e síncrono), D (nível, borda, com CLEAR e SET), JK (borda, mestre-escravo, K invertido), T (com SET ou RESET); circuitos integrados de dois flip-flops D e JK com SET e RESET; monoestável disparado por borda de subida (tempo 10 ms, redisparável ou não; versão com entrada invertida); contador de 4 bits; meio somador, somador completo, somador de 4 bits; registradores de deslocamento de 8 bits (entrada paralela e saída série, e o inverso); chave hexadecimal; mostradores de 7 segmentos (com decodificador ou por segmento).

Semântica das bordas: uma borda é a troca de nível detectada entre dois instantes de avaliação; flip-flops de borda leem as entradas de dados no valor imediatamente anterior à borda do relógio.

### 17.2 Módulo lógico de blocos de função

**Módulo** (da referência): embute um circuito digital num circuito eletropneumático ou eletro-hidráulico. Variantes com 6, 8 ou 16 entradas e saídas elétricas (14, 18 ou 34 conexões, incluindo a alimentação). Duplo clique abre o circuito interno numa janela própria, que pode ser editada e simulada separadamente; ao fechar a janela ou voltar ao circuito original, as mudanças são adotadas no módulo. O circuito interno inicial é uma fileira de entradas e outra de saídas. Consumo da alimentação: 250 Ω.

**Entradas** (I): dentro de um módulo, recebem um número I1 a I16 que as liga ao terminal do módulo; o terminal com mais de 10 V torna a entrada alta. Fora de um módulo, a entrada tem um conector elétrico próprio com o mesmo limiar de 10 V. Também podem ser alternadas por clique.

**Saídas** (Q): dentro de um módulo, Q1 a Q16 colocam 24 V no terminal correspondente quando altas. Fora de um módulo, têm conector elétrico próprio com 24 V.

**Marcadores** (M): saídas virtuais que repetem a entrada; na partida podem começar altos ou baixos conforme configuração (padrão baixo).

**Constantes**: nível alto, nível baixo. Pino de bloco não ligado vale alto nos blocos E com borda (da referência).

| Bloco | Comportamento (da referência) | Parâmetros e padrões |
|---|---|---|
| E, NÃO-E, OU, NÃO-OU, OU exclusivo, NÃO | Lógica combinacional | |
| E com borda, NÃO-E com borda | Saída alta só se todas as entradas estão altas e pelo menos uma estava baixa no ciclo anterior | |
| Retardo na ligação | Borda de subida em Trg inicia o tempo; se Trg continua alto até o fim, Q sobe; Trg baixo antes do fim zera o tempo; Q desce quando Trg desce | 3 s (0 a 100) |
| Retardo no desligamento | Q sobe com Trg; na descida de Trg começa o tempo e Q desce no fim; nova subida reinicia; R zera tempo e saída | 3 s |
| Retardo na ligação e no desligamento | Combinação dos dois | 3 s e 6 s |
| Retardo na ligação com memória | Borda de subida inicia o tempo, Q sobe no fim; novas trocas de Trg não afetam; só R zera | 3 s |
| Auto-retenção | S liga, R desliga | |
| Relé de impulso | Cada borda de subida em Trg alterna Q; R zera | |
| Relé de passagem (pulso) | Q sobe com Trg e desce no fim do tempo ou quando Trg desce antes | 3 s |
| Relé de passagem por borda | Q sobe com a borda de Trg e desce no fim do tempo; nova borda antes do fim reinicia o tempo | 3 s |
| Temporizador | Q sobe no tempo de ligar e desce no de desligar; opção de repetir a cada período | ligar 10 s, desligar 30 s, repetir 60 s |
| Contador crescente e decrescente | Cada borda de subida em Cnt soma 1 (Dir baixo) ou subtrai 1 (Dir alto); Q alto quando contagem ≥ valor; R alto zera e bloqueia a contagem | 5 (0 a 9999) |
| Gerador de pulsos simétrico | Com En alto, alterna Q a cada tempo de pulso | 0,5 s (0,0005 a 100) |
| Gerador de pulsos assíncrono | Tempo de pulso e de pausa; INV inverte a saída só com EN alto | 3 s e 1 s |
| Gatilho de frequência | Conta pulsos em Fre durante o intervalo de medição; Q sobe se a frequência medida passa da frequência de ligar e desce quando fica igual ou abaixo da de desligar | 6 Hz, 2 Hz, 5 s |

**Ciclo de avaliação** (Modelo proposto): os blocos são avaliados em ordem topológica a cada evento discreto e a cada intervalo de saída; temporizadores geram eventos de tempo exatos (18.2). Laços de realimentação sem atraso usam o valor do ciclo anterior para a ligação que fecha o laço (a verificação do desenho avisa "laço digital", 5.14).

### 17.3 Mecânica e acoplamentos

- **Régua de distância** (acoplamento linear): posicionada junto a um cilindro, tem até seis marcas com rótulo e faixa de atuação [x_i1, x_i2] em mm (−1 = não usada). Uma chave ou sensor com o mesmo rótulo é acionado enquanto a posição do êmbolo está na faixa. Regras completas em 10.3.
- **Came e chave de came**: no modo de edição, válvulas mecanicamente acionadas que estão acionadas na posição inicial do circuito mostram automaticamente a chave de came (da referência).
- **Ligação mecânica representada**: linha tracejada entre componentes acoplados (10.5); não tem física própria.
- **Conector mecânico do cilindro** (rótulo 3) e **junta rígida linear**: acopla rigidamente dois cilindros (mesma posição e velocidade, forças somadas). Modelo proposto: restrição algébrica `x_a = x_b` resolvida junto com as equações de força.
- **Componentes rotacionais** (com um ou dois flanges): eixo com inércia e atrito que liga máquinas elétricas, motores hidráulicos e pneumáticos e cargas. Flanges ligados giram juntos; torques se somam.
- **Animações** (módulos de esteira e conjuntos automotivos): a esteira anda com velocidade proporcional à rotação do motor ligado; peças sobre a esteira acionam sensores ópticos ou indutivos pela posição. Modelo proposto: velocidade linear `v = ω·r` com r = 10 mm.

### 17.4 Componentes automotivos

O grupo automotivo do Anexo A reúne chaves especiais (ignição e partida, luz, farol de neblina, pisca alerta, limpador, chave configurável de 3 a 6 posições), unidades de controle (sinal PWM, freio ABS, controle de pressão do óleo), sensores (Hall, indutivo de rotação, detonação, massa de ar por filme quente, pressão), atuadores (unidade proporcional, motor de partida, motores do limpador) e animações de freio (disco de pinça fixa e flutuante, tambor, pedal com cilindro mestre). Todos são combinações dos modelos elétricos desta seção e hidráulicos da seção 15, com os parâmetros do Anexo A. Prioridade OPCIONAL na primeira versão.

---

## 18. Método numérico, eventos e tempo real

### 18.1 Formulação do sistema

**OBRIGATÓRIO** na essência (o método exato é livre, os resultados dos testes da seção 21 não):

- Variáveis do sistema global:
  - **estados contínuos** x: pressões de nós fluídicos e de câmaras, posições e velocidades de êmbolos e massas, posição de carretéis em comutação, correntes de indutores e de enrolamentos, tensões de capacitores, temperaturas, velocidades angulares, variáveis internas de controladores (integrais, filtros);
  - **variáveis algébricas** y: vazões e correntes nos conectores, potenciais elétricos, forças de atrito em aderência, grandezas derivadas usadas por outros componentes;
  - **variáveis de modo** m (discretas): posição alvo de válvulas, estado de relés, contatos e chaves, aderência ou deslizamento, êmbolo livre ou em batente, níveis lógicos, estados de flip-flops e temporizadores, etapas de GRAFCET, fusível intacto ou queimado;
  - **parâmetros** θ (constantes durante a simulação, exceto os ajustáveis por controle deslizante, que mudam só em eventos) e **entradas** u (comandos do usuário, GRAFCET em modo controle, OPC, módulo de E/S, controle de jogo).
- Sistema: `F(t, x, ẋ, y, m, θ, u) = 0`, com funções de cruzamento `g(t, x, y, m)` e regras de atualização discreta `m⁺ = h(m, pre(m), x, y, u)`.
- Montagem: cada classe de componente fornece seus resíduos locais, as derivadas parciais locais (analíticas ou por diferenciação automática), suas funções de cruzamento e suas regras de evento. O montador de rede soma as contribuições nos nós (soma de fluxos que entram nos componentes) e monta o jacobiano esparso.
- Nós fluídicos têm sempre capacitância (3.3), logo a pressão de nó é estado e nunca há pressão puramente algébrica. Nós elétricos são algébricos (análise nodal modificada, 16.1).
- **Índice**: o programa de referência faz redução de índice simbólica e "tearing" (2.1). A reescrita deve evitar sistemas de índice alto por construção:
  - acoplamentos mecânicos rígidos (cilindros unidos por junta rígida, flanges rotacionais ligados) são fundidos num único corpo com massas ou inércias somadas e forças ou torques somados, sem equação de restrição;
  - laços só de fontes de tensão ideais e capacitores recebem uma resistência série de 1 mΩ (Modelo proposto) e aviso;
  - cortes só de fontes de corrente e indutores recebem uma condutância paralela de 10⁻⁹ S (Modelo proposto) e aviso;
  - êmbolo em batente e massa em aderência trocam a equação de movimento por `v = 0` (a força de reação vira variável algébrica), o que mantém o índice 1.
- **Rigidez**: um nó pneumático de 10⁻⁶ m³ ligado por uma restrição comum tem constante de tempo da ordem de 10 µs; a mola de óleo de um cilindro hidráulico pequeno oscila na faixa de centenas de hertz; a lógica digital troca em nanossegundos. O integrador **tem de ser implícito** (estável para sistemas rígidos), com passo limitado pela precisão e não pela estabilidade.

### 18.2 Integração, eventos e iteração de eventos

**Integrador recomendado**: BDF de ordem variável de 1 a 5 e passo variável, para sistemas DAE de índice 1, com Newton modificado e fatoração LU esparsa (padrão de esparsidade fixo durante a simulação: projetar os componentes para que a mudança de modo altere valores e não a estrutura do jacobiano). Alternativa aceitável: Radau IIA de ordem 5. Passo máximo: o intervalo de saída (1 ms), para que pulsos curtos não passem despercebidos entre duas verificações de cruzamento.

**Eventos de estado** (cruzamento de zero de g, OBRIGATÓRIO para estes casos):

| Origem | Função de cruzamento | Efeito no evento |
|---|---|---|
| Batente de cilindro | `x − 0` e `x − x_max` com velocidade no sentido do batente | Modo "em batente", `v = 0` (choque inelástico, Modelo proposto), mudança de estado para "simular até mudança de estado" |
| Saída do batente | força resultante para fora do batente | Modo "livre" |
| Aderência | `v` cruza 0 com força motriz menor que o atrito estático | Modo "aderido", `v = 0` |
| Deslizamento | `abs(F_motriz) − F_estático` cruza 0 | Modo "deslizando" no sentido da força |
| Comutação de válvula | `ΔF − F_min` e `F_mola − F_min` (14.7) | Nova posição alvo, início do percurso do carretel, mudança de estado |
| Limiares elétricos | `abs(u) − vMin` de bobinas e solenoides, tensão de atracação e de desligamento (16.4), limiares de sensores e comparadores | Mudança de modo com o atraso da classe (evento de tempo) |
| Limiares digitais | `u − 0,8 V`, `u − 2,0 V` (TTL), `u − 10 V` (módulo lógico), `u − 17 V` (CLP-GRAFCET) | Novo nível lógico |
| Proteções | dano do fusível `D − 1`, temperatura do bimetal `θ − θ_disparo`, corrente magnética `abs(i) − k·I_N` | Abertura |
| Tiristor, triac, diac | corrente de gatilho e de manutenção, tensão de disparo | Condução ou bloqueio |
| Pressostatos, válvulas de sequência com histerese, temporizadores pneumáticos | pressão menos limiar | Comutação |
| GRAFCET | comparações entre colchetes e condições com variáveis contínuas (12.6) | Reavaliação das transições |

**Eventos de tempo** (instante conhecido de antemão, o integrador para exatamente nele): fim do percurso de carretel (`onDelay`, `offDelay`), atrasos de relés e de bobinas, retardos de relés temporizados, temporizadores do módulo lógico, retardos do GRAFCET, bordas de geradores PWM, retangulares e de pulsos, pontos de perfil, monoestáveis, atraso sorteado de portas lógicas (17.1), comandos do usuário (aplicados no instante seguinte ao clique, 8.4), instantes de saída.

**Tratamento de um evento** (Modelo proposto, inspirado na iteração de eventos com valores anteriores do programa de referência):

```
1. ao fim de um passo, avaliar todas as g; se alguma trocou de sinal,
   localizar o primeiro cruzamento por regula falsi (Illinois) no polinômio
   interpolador, com tolerância de 10⁻¹² s · máx(1, |t|)
2. avançar até t_e (instante do evento); guardar pre(m) = m
3. repetir até ponto fixo (no máximo 100 iterações):
     a. aplicar comandos e entradas externas pendentes
     b. atualizar modos elétricos (relés, solenoides, sensores, proteções)
     c. acomodar a lógica combinacional; flip-flops de borda leem pre(m) do relógio
     d. evoluir o GRAFCET com a regra de evolução fugaz (12.5)
     e. atualizar modos mecânicos (batentes, aderência) e alvos de válvulas
     f. reinicializar as variáveis algébricas (resolver F com x fixo, salvo
        saltos explícitos como v = 0 no batente)
     g. reavaliar as condições; se nenhum modo mudou, sair
   se não convergir: aviso "laço de eventos sem convergência" (8.8) e pausar
4. registrar se houve mudança de estado (batente, válvula, relé, chave)
5. reiniciar o integrador com ordem 1 e passo inicial pequeno
   (10⁻⁶ s ou o estimado pelo erro local)
```

- **Proteção contra trepidação**: limiares que podem oscilar têm histerese explícita (atracação e desligamento de relés, F_min das válvulas, histerese de comparadores). Leis de vazão e de diodos são contínuas e suavizadas (14.2, 16.6), sem eventos. Modelo proposto: se ocorrerem mais de 1000 eventos em 1 ms de tempo simulado, avisar e pausar.
- **Falha numérica**: se o passo cair abaixo de 10⁻¹⁴ s · máx(1, |t|) ou o Newton falhar no passo mínimo, pausar com a mensagem de 8.8, listando os componentes donos das variáveis com maior erro.

### 18.3 Estado inicial consistente

**OBRIGATÓRIO** (a ordem é Modelo proposto):

1. Converter parâmetros para SI e validar faixas (8.2).
2. **Modos iniciais**:
   - chaves, botões e válvulas manuais na posição de repouso, salvo as marcadas como acionadas ou travadas no desenho;
   - válvulas direcionais na posição inicial do símbolo (posição desenhada, ou a definida pelo parâmetro de posição inicial), sem percurso em andamento;
   - êmbolos na posição inicial do parâmetro, velocidade zero, modo livre ou em batente conforme a posição;
   - relés soltos; contadores em zero; temporizadores parados; fusíveis intactos; disjuntores fechados (16.5);
   - flip-flops e marcadores no estado inicial configurado (padrão baixo); `T_var` das portas sorteado (17.1);
   - GRAFCET: etapas iniciais ativas, demais inativas, variáveis em 0 (12.5, regra 11).
3. **Estados contínuos iniciais**:
   - nós fluídicos à pressão atmosférica (relativa zero), salvo componentes com pressão inicial própria (pré-carga de acumulador, reservatório com pressão inicial);
   - tensões de capacitores e correntes de indutores em zero (ou valor inicial da classe);
   - temperaturas iguais à temperatura ambiente da página; rotações em zero.
4. Resolver `F(0, x0, ẋ0, y0, m0) = 0` em ẋ0 e y0 com x0 fixo, por Newton a partir de y = 0. Se falhar: continuação por fontes (escalar todas as fontes independentes de 0 a 1 em 10 passos) e, na parte elétrica, condutância mínima decrescente de 10⁻³ S a 10⁻¹² S.
5. Iteração de eventos em t = 0 (18.2): bobinas já alimentadas iniciam seus atrasos, válvulas com solenoide energizado iniciam o percurso (não começam comutadas), a lógica se acomoda, o GRAFCET resolve a evolução fugaz inicial.
6. Gravar a amostra de t = 0 e um **instantâneo** completo do estado inicial.

"Redefinir" (8.1) restaura esse instantâneo sem reconstruir o modelo, desde que o circuito não tenha mudado. O programa de referência expõe salvar e restaurar o estado completo no núcleo (2.1).

### 18.4 Tolerâncias, passos e saídas

| Item | Programa de referência | Recomendação para a reescrita |
|---|---|---|
| Método | automático (o núcleo escolhe entre os integradores de 2.1) | BDF de ordem variável (18.2) |
| Tolerância relativa | 10⁻⁸ | 10⁻⁶ no uso normal; 10⁻⁸ no modo de verificação dos testes |
| Tolerância absoluta | 10⁻⁸ nas unidades internas do modelo (MPa, g/s, l/min, V, A) | por tipo de variável: pressão 0,1 Pa; posição 10⁻⁹ m; velocidade 10⁻⁹ m/s; potencial 10⁻⁶ V; corrente 10⁻⁹ A; vazão volumétrica 10⁻¹² m³/s; vazão mássica 10⁻¹² kg/s; temperatura 10⁻⁶ K; carretel 10⁻⁹ |
| Passo | automático (`auto-step`) | automático; passo máximo igual ao intervalo de saída |
| Passo com `auto-step` desligado | não documentado | Modelo proposto: passo fixo igual ao intervalo de saída, BDF2 de passo constante, eventos ainda localizados |
| Intervalo de saída | 1 ms (`output-interval`) | idem, configurável de 0,1 ms a 100 ms |
| Tempo final | praticamente infinito | idem |

**Saídas observadas**: a lista é montada na construção (8.2, item 9). A cada instante de saída, as variáveis observadas são interpoladas pelo polinômio do integrador e gravadas num buffer circular. Modelo proposto: capacidade mínima de 10 minutos de tempo simulado por variável a 1 ms; acima disso, os diagramas guardam mínimo e máximo por intervalo de tela (o núcleo de referência oferece simplificação de pontos nos plotadores).

### 18.5 Tempo real, passo único e desempenho

- Laço e câmera lenta: 8.3 e 8.4.
- **Passo único**: avança 0,05 s de tempo simulado (Modelo proposto dentro da faixa de 0,01 a 0,1 s citada pela referência) e pausa.
- **Simular até mudança de estado**: executa até a primeira iteração de eventos que registre batente atingido, válvula comutada ou acionada, relé comutado ou chave acionada (18.2, passo 4), e pausa nesse instante.
- **Valores alterados pelo usuário** (controles deslizantes, cliques) entram como eventos (8.4) e nunca durante um passo do integrador.
- **Desempenho mínimo** (RECOMENDADO como critério de aceitação): um circuito didático de 100 componentes deve rodar a 100 % do tempo real com folga num PC comum de escritório; um circuito de 300 componentes deve rodar sem travar a interface, ainda que abaixo do tempo real (a barra de status mostra a porcentagem, 8.3).

---

## 19. Formatos de arquivo

### 19.1 Visão geral

Os arquivos do programa de referência são XML. Os nomes de elementos e atributos abaixo são fatos de interoperabilidade (regra 4 de 0.2). O **elemento raiz** de cada tipo de arquivo é formado por um nome de família fixo seguido do número de geração do formato; esse nome de família é o nome interno da plataforma do programa de referência e por isso aparece mascarado como `…` (por exemplo `<…8>` para páginas de circuito).

| Arquivo | Extensão na referência | Raiz | Conteúdo | Recomendação |
|---|---|---|---|---|
| Página de circuito | `.circ` | `<…8>` | XML compactado com GZIP (ou XML puro, se a opção de compactar estiver desligada, 4.8) | OBRIGATÓRIO ler e gravar o formato próprio; ler o da referência é RECOMENDADO |
| Página de circuito antiga | `.ct` | outra geração | formato de uma versão antiga do programa, não compactado | OPCIONAL |
| Projeto | `.…prj` (iniciais do produto mais "prj"); projetos antigos `.prj` | `<…2>` | arquivo único com a árvore do projeto (4.4) e as páginas embutidas (19.6) | OBRIGATÓRIO no formato próprio |
| Modelo de projeto | `.…pjt` | `<…2>` | mesmo formato do projeto, com páginas vazias e propriedades | RECOMENDADO |
| Quadro de desenho | `.frm` | `<…2>` | página só com o quadro e seus campos de atributo (6.2) | RECOMENDADO |
| Biblioteca de símbolos | `.lib` | `<…4>` | árvore de pastas com circuitos embutidos (19.6) | OBRIGATÓRIO no formato próprio |
| Símbolo avulso | `.sym` | `<…2>` | um símbolo com camadas, do editor de símbolos | RECOMENDADO |
| Tabela | `.tbl` | raiz sem número de geração | definição de tabela (6.7) | OPCIONAL |
| Apresentação | `.shw` | texto | primeira linha: número de ordem e título; demais linhas: um caminho de item por linha (7.4) | OPCIONAL |
| Perfil do usuário | `.…cpf` | `<…-profile>` | faixa de opções, opções, classes liberadas, referências de arquivos (7.2) | RECOMENDADO, com extensão própria |
| Registro de diagrama | `.txt`, `.csv`, `.log` | texto | dados de diagramas de estado e osciloscópio (9.3) | OBRIGATÓRIO exportar CSV |
| Desenho CAD | `.dxf` | texto | importação (6.11) | RECOMENDADO |

A reescrita deve usar **extensões e nome de raiz próprios**. Ler arquivos do programa de referência (vindos do próprio usuário) é recurso de migração; gravar no formato da referência é OPCIONAL e exige o nome exato da raiz, que a equipe obtém de um arquivo do usuário, nunca do programa de referência.

### 19.2 Página de circuito: estrutura e propriedades

Atributos da raiz: `creator` (nome do programa que gravou; a leitura aceita qualquer valor), `version` (versão do programa, quatro números), `file-id` (24 dígitos hexadecimais, identificador único sorteado na criação do arquivo e mantido nas gravações seguintes).

Filhos da raiz, na ordem em que aparecem: seções `<section type="...">`:

1. `preview-images`: miniatura `<binary width="160" height="160" size="51200">` em Base64 (2 bytes por ponto). Leitura OPCIONAL; a gravação pode omitir a seção ou gravar uma miniatura própria.
2. `properties` (atributo `page-number`): propriedades da página (tabela abaixo).
3. `symbol-graphics`: símbolos usados na página (19.4). Cada componente aponta para um símbolo por `symbol-ref`; o arquivo é autossuficiente e abre mesmo que a biblioteca mude.
4. `failure-models`: configurações de falha (19.3).
5. `drawing-layers`: camadas de desenho (`<drawing-layer ident name editable>`; a camada 0 é a do quadro de desenho, não editável; a camada 1 é a camada padrão dos objetos e pode não estar declarada).
6. `circuit-objects`: componentes, grupos, textos, linhas e ligações (19.3).

**Sistema de coordenadas**: unidade de 0,25 mm; origem no canto superior esquerdo da folha; y cresce para baixo. O **módulo básico** `M` é 1,5 mm (6 unidades) e é o passo padrão da grade (5.10). O arquivo traz um comentário XML com a conversão ("1 = 0,1667 M = 0,25 mm"); a leitura deve ignorar comentários.

**Propriedades da página** (valores padrão do arquivo de exemplo, que coincidem com as opções globais de fábrica):

| Elemento | Atributo ou parâmetro | Padrão | Significado |
|---|---|---|---|
| `drawing-size` | `width`, `height`, `unit` | 210, 297, mm | Tamanho da folha (A4 retrato) |
| `basic-length` | `M`, `unit` | 1.5, mm | Módulo básico de desenho |
| `simulation-properties` | `inherit` | true | Herdar do nó do projeto ou das opções globais |
| | `auto-step` | true | Passo automático (18.4) |
| | `output-interval` | 0.001 (s) | Intervalo de saída |
| | `slow-motion-factor` | 1 | Fator de câmera lenta (8.3) |
| | `sync-screen` | true | Sincronizar com a tela (8.3) |
| | `line-color-digi-hi` | #FF00FF00 | Cor da linha digital em nível alto (ARGB) |
| | `ideal-lines` | false | Tratar linhas como ideais (3.3) |
| `grafcet-properties` | `inherit` | true | |
| | `grafcet-mode` | 1 | Modo do GRAFCET (12.1). Modelo proposto da numeração: 0 desenho, 1 observação, 2 controle |
| | `grafcet-enable-monitoring` | true | Monitoramento de ações (12.8) |
| | `grafcet-pause-on-action-failed` | true | Pausar quando uma ação falhar |
| | `grafcet-sound_on-action-failed` | false | Tocar som quando uma ação falhar |
| `physical-env-properties` | `env_temp` | 20 °C | Temperatura ambiente |
| | `atmos_press` | 1000 hPa | Pressão atmosférica |
| `physical-fluid-properties` | `init_temp` | 20 °C | Temperatura inicial do fluido |
| | `density40`, `density100` | 865, 865 kg/m3 | Densidade a 40 °C e 100 °C |
| | `kin_visco40`, `kin_visco100` | 22, 4.4 mm2/s | Viscosidade cinemática a 40 °C e 100 °C |
| | `bulk_mod_sim` | 18000000 hPa | Módulo de compressibilidade (1,8·10⁹ Pa; ver 3.2) |
| | `spec_heat` | 2100000 com o texto de unidade "kJ/(kg.K)" | Calor específico; o valor físico é 2,1 kJ/(kg·K) (o número gravado corresponde a mJ/(kg·K), um milhão de vezes menor que a unidade escrita; ao ler arquivos da referência, aplicar essa correção) |
| `page-division` | `row-tab-stops`, `col-tab-stops` | "0 198 396 594 792 990 1188" e "0 210 420 630 840" | Divisões de página (6.3), em unidades de 0,25 mm |
| | filhos `row-descriptions`, `col-descriptions` | A a F; 1 a 4 | Rótulos das faixas, um por linha de texto |
| `designation-format-strings` | `fluidic`, `electric`, `user-defined` | `[%IN%-][%CT%][%CM%][:%CN%]`, `[=%IN%][+%LC%][-%CM%][:%CN%]`, `[%CM%]` | Formatos de designação (3.6) |
| | `frame-fluidic`, `frame-free-input`, `inherit` | true, false, false | Formato usado pelo quadro; entrada livre |
| `detailed-designation` | `circuit-id` | vazio | Identificador do circuito |
| `cross-reference` | `format-string` | `[/%PN%][.%CL%]` | Formato de referência cruzada (6.4) |

Parâmetros com unidade seguem a forma `<parameter ident="..." value="..." unit="..."/>`. A unidade é texto (por exemplo `bar`, `MPa`, `hPa`, `l/min`, `l/(min.bar)`, `N.s/m`, `mm`, `m`, `°C`, `kg/m3`, `mm2/s`, `Ohm`, `V`, `A`, `s`, `ms`, `1/min`, `N.m`, `kW`). A leitura converte para SI por uma tabela de unidades; unidade desconhecida gera aviso e preserva o texto.

### 19.3 Objetos do circuito, ligações e falhas

**Componente** `<component>`:

| Atributo | Significado |
|---|---|
| `ident` | Identificador interno do objeto no arquivo ("O" seguido de número), único no arquivo, usado nas ligações e referências |
| `x1`, `y1`, `width`, `height` | Retângulo envolvente em unidades de 0,25 mm |
| `object-ref` | Classe do componente (identificador do Anexo A, por exemplo `Pneu.Supply.AirSupply`). Ausente em símbolos puramente gráficos (bujões de distribuidor, símbolos sem modelo) |
| `symbol-ref` | Símbolo na seção `symbol-graphics` |
| `layer-ref` | Camada de desenho |
| `rotation` | Rotação em graus (múltiplos de 90 no uso normal) |
| `scale-x`, `scale-y` | Escala; −1 espelha |
| `parts-list` | false exclui das listas de peças |
| `fs4-name` | Nome do componente no formato de uma versão antiga (compatibilidade; preservar). As classes com sufixo `FS3` e `FS4` no Anexo A também existem por compatibilidade com circuitos dessas versões |
| `logo-box-ref` | Módulo lógico a que o objeto pertence (17.2) |
| `z-location`, `style` | Ordem de desenho e estilo |

Filhos do componente:

- `<parameter ident value/>`: parâmetros sem unidade (inteiros, booleanos, enumerações, textos), por exemplo `error_mode`, `posNo`.
- `<const ident value unit/>`: parâmetros reais com unidade, por exemplo `p0_r = 6 bar`, `qNN_f = 1000 l/min`.
- `<output ident unit/>`: unidade escolhida para exibir uma saída.
- `<dki-data>`: dados de documentação: `<designation value display-ref auto-designation/>` (identificação, texto que a exibe, se é automática) e `<description value/>`.
- `<classification-data><type value/></classification-data>`: tipo ou código de catálogo do usuário.
- `<user-data>`: atributos do usuário `<attribute user-ident name value/>`. Nomes que começam com `~` são chaves da tabela de traduções (por exemplo `~DKISupplier`, fornecedor; `~DKIDescription`, descrição).
- `<connector ident con-ref/>`: liga o nome do conector no modelo (`ident`, por exemplo `C1`, `A`, `LP`) ao conector do símbolo (`con-ref` = camada + "." + número do conector no símbolo, por exemplo `StaticLayer.1`).
- `<state ident value/>`: estado de interface persistido (por exemplo `modeManual`, `mode`, `mouseDown`, `out3`).

Parâmetros ausentes no arquivo valem o padrão da classe (Anexo A). Parâmetros desconhecidos são preservados.

**Grupo** `<group>`: mesmos atributos de posição, camada e rotação; contém componentes, textos e outros grupos.

**Caixa de texto** `<text-box>`: texto livre ou ligado. `is-link="true"` e `link-refs` (números de objeto) indicam que o texto mostra um atributo de outro objeto (5.12); `value` guarda o último texto calculado; `visible` controla a exibição; `multi-link-refs` liga vários objetos.

**Linha com modelo físico** `<line ident object-ref>`: objeto que guarda o modelo de uma ligação não ideal (por exemplo `Pneu.Supply.LongLine`), com `dki-data`, atributos do usuário (seção e comprimento do tubo, como "2.5 mm" e "0.5 m"), parâmetros (`L`, modo de falha) e valores de falha.

**Ligação** `<connect>`:

| Atributo | Significado |
|---|---|
| `con1`, `con2` | Extremidades: identificador do componente + "." + nome do conector, por exemplo `O15115.A` |
| `ident` | Normalmente `con1` + "_" + `con2` |
| `line-ref` | Objeto `<line>` com o modelo físico da ligação |
| `points` | Vértices da polilinha, pares "x,y" separados por espaço; o primeiro é "0,0" (coordenadas relativas à extremidade `con1`) |
| `tube-list` | Incluir na lista de tubos (6.8) |

Derivações em T: o arquivo de exemplo não as contém. Modelo proposto para o formato próprio: objeto `<junction ident x1 y1 domain/>` usado como extremidade de `connect` na forma `ident.1`. Na leitura de arquivos da referência, aceitar ligações em que várias `connect` compartilham uma extremidade.

**Configurações de falha** (seção `failure-models`, 11.2):

```xml
<failure-configuration title="E1" intact-col="#FF90EE90" defect-col="#FFFFFF00"
                       repair-mode="specific-failure" display-false-diag-duration="5">
  <component-failure ident="O15146" failure-case="4">
    <const ident="GLeak_err" value="1" unit="l/(min.bar)"/>
    <const ident="Fv_err" value="100000" unit="N.s/m"/>
  </component-failure>
</failure-configuration>
```

- `title`: nome da configuração; `intact-col` e `defect-col`: cores de componente intacto e defeituoso no modo de reparo; `repair-mode`: modo de reparo (o valor do exemplo exige identificar a falha específica); `display-false-diag-duration`: segundos de exibição de um diagnóstico errado.
- `component-failure`: componente (`ident` do objeto) e número do modelo de falha da classe (`failure-case`, índice na lista de modelos de falha do Anexo A); os `const` são os parâmetros de falha.

### 19.4 Símbolos, camadas e animação

**Símbolo** `<symbol ident width height>` contém uma ou mais **camadas** `<symbol-layer>`:

| Atributo da camada | Significado |
|---|---|
| `ident` | Nome da camada (por exemplo `StaticLayer`, `default`, `Spring`, `Slide`, `Active`, `Inactive`, `Broken`, `PosN`). O nome é a chave usada pelas regras de animação |
| `ref-x`, `ref-y` | Ponto de referência da camada (origem das coordenadas dos elementos, centro de rotação e de escala) |
| `visible` | false: camada oculta até que uma regra a mostre |
| `pic-var-ox`, `pic-var-oy` + `multiplier-ox`, `multiplier-oy` | Deslocamento contínuo: `deslocamento = multiplicador · valor da variável`, em unidades de desenho. Exemplo: carretel de válvula com `multiplier-oy = −24` desloca uma caixa (24 unidades = 6 mm) por unidade de posição |
| `pic-var-sx`, `pic-var-sy` + `multiplier-sx`, `multiplier-sy` | Escala contínua. Modelo proposto: `fator = 1 + multiplicador · valor`, em torno do ponto de referência (molas que encolhem e esticam, haste que cresce) |
| `pic-var-rot` + `multiplier-rot` | Rotação contínua: `ângulo [graus] = multiplicador · valor` (ponteiros, eixos de motor) |
| `scale-x`, `scale-y` | Escala fixa da camada |

As variáveis de animação (`PIC_...`, `C1_x` etc.) são saídas do modelo da classe (o Anexo A lista as saídas, inclusive as de animação).

**Elementos gráficos** dentro das camadas:

| Elemento | Atributos |
|---|---|
| `line` | `x1`, `y1`, `x2`, `y2`; coordenada final ausente repete a inicial (`x2` ausente: linha vertical; `y2` ausente: horizontal) |
| `polyline` | `points` ("x,y x,y ..."), `fill-color` (fechada e preenchida quando presente) |
| `rect` | `x1`, `y1`, `width`, `height`, `fill-color`, `fill-color2` e `gradient-angle` (gradiente) |
| `circle` | `cx`, `cy`, `r` |
| `ellipse` | `cx`, `cy`, `rx`, `ry` |
| `arc` | `cx`, `cy`, `r`, `start`, `end` (graus) |
| `text` | `x1`, `y1`, `height`, `font`, `halign`, `valign`, `rotation`; conteúdo é o texto, que pode conter referências a atributos (por exemplo identificação + conector) |
| `connector` | ver abaixo |

Atributos comuns: `color` e `fill-color` em ARGB hexadecimal (`#AARRGGBB`), `pen-width`, `style` (por exemplo `dot` para pontilhado), `start-cap` e `end-cap` (pontas: setas `arrow1`, `arrow2`, traço perpendicular `ortho1` e outras).

**Conector do símbolo** `<connector>`: `type` (`pneumatic`, `hydraulic`, `electric`, `digital`, `rotational`, `grafcet`, e os tipos de rótulo `electric-label`, `mechanical-label`, `prop-electric-label`, `rotational-label`), `ident` (número no símbolo), `designation` (texto impresso, por exemplo "1", "2", "C1"), `cx`, `cy`, `r` (raio de captura), `display-ref` (texto que mostra a designação), `text-pos-x`, `text-pos-y`, `text-alignment`, `visible`, `label` (rótulo fixo, por exemplo I0 a I7 e Q0 a Q7 no CLP), `link-type` (tipo de ligação por rótulo, por exemplo chave de cilindro ou alvo de bobina de válvula, 10.1).

**Regras de animação discreta** (OBRIGATÓRIO na função; a forma abaixo é a do programa de referência e é um bom modelo): cada classe de componente traz **manipuladores de evento** nos seus metadados:

```xml
<eventhandler type="ValueChanged" vars="BG1_on">
  <if><equal var="BG1_on" value="true"/></if>
  <then><action show-layers="LED_BG1" show-others="false" hide-others="false"/></then>
  <else><action hide-layers="LED_BG1" show-others="false" hide-others="false"/></else>
</eventhandler>
```

| Tipo de manipulador | Quando dispara | Uso |
|---|---|---|
| `ValueChanged` | uma das variáveis de simulação listadas em `vars` muda | trocar camadas (contato aberto ou fechado, lâmpada acesa, relé atracado, sentido de rotação), cores, sons |
| `MouseDown`, `MouseUp` | clique sobre o símbolo durante a simulação | acionar botões e válvulas manuais (variável `mouseDown`) |
| `LinkChanged` | o estado vindo de um rótulo muda | mostrar a seta de acionamento num contato ligado |
| `EditChanged` | um parâmetro muda no modo de edição | mostrar a posição escolhida de uma chave seletora no desenho |

Condições: `if`, `elsif`, `else`, `then`, `do` (sem condição), comparações `equal`, `less`, `less-or-equal`, `greater`, `greater-or-equal`, combinadas por `and` e `or`.

Ações:

| Ação | Efeito |
|---|---|
| `var` + `value` (ou `value-ref`) | Atribuir valor a uma variável de estado do componente |
| `show-layers`, `hide-layers` | Mostrar ou ocultar as camadas listadas (separadas por vírgula) |
| `show-others`, `hide-others` | Mostrar ou ocultar todas as camadas não listadas |
| `show-layer-ref`, `hide-layer-ref` | Mostrar ou ocultar as camadas cujos nomes estão num parâmetro de texto da classe (por exemplo o parâmetro `pos0-layer` vale "StaticLayer,Pos0") |
| `color-layers` + `bg-color`, `bg-alpha`, `fg-color`, `fg-alpha` | Colorir camadas com cor e transparência vindas de variáveis (LED com brilho) |
| `move-layers` + `offsetX`, `offsetY`, `multiplierY` | Deslocar camadas por variável |
| `rotate-layers` + `rotation` | Girar camadas por variável |
| `scale-layers` + `scaleY` | Escalar camadas por variável |
| `animate-line-layers` + `pressure`, `flow`, `type`, `direction` | Colorir e animar linhas internas do símbolo como as linhas de ligação (8.7) |
| `play-sound` (+ `loop`), `stop-sound` | Tocar ou parar um som (8.7) |

Na reescrita, as regras de animação de cada classe precisam ser **escritas de novo** junto com os símbolos (o Anexo A não as reproduz). Recomendação: manter este mesmo esquema declarativo nos metadados das classes do novo programa.

**Mostradores de valor no símbolo** (`value-display`, 8.7): `param` (variável mostrada), `rel-x`, `rel-y` (posição relativa), `adj-h`, `adj-v` (alinhamento), `size`, `decimals` ou `format` (formato de tempo), `abs-val`, `suffix`, `solid-bg`, `sim-mode` e `edit-mode` (em que modo aparece), `printer` (sai na impressão), `unit-pos`.

**Indicação de sentido de fluxo** (`flow-dir-display`): seta no símbolo com distância, posição e comprimento.

### 19.5 Metadados das classes de componentes

Os metadados de cada classe (fonte principal do Anexo A) têm esta estrutura, recomendada também para a biblioteca do novo programa:

- `<class>`: `ident` (nome curto), nome completo do modelo (identificador do Anexo A, por exemplo `Pneu.Supply.AirSupply`), `domains` (domínios físicos), `title` (chave de tradução do nome exibido), `alias`, `comp-type` (tipo para relatórios e GRAFCET), `help-id`, `inherit-designation`, `designation-pos`, `connectors-pos`, `symmetric-connectors`, `is-secondary-element` (elemento secundário, como contato ligado a uma bobina), `file-version`.
- `<const>` e `<parameter>`: `ident`, `type` (Real, Integer, Boolean, String, enumeração), `value` (padrão), `unit` (unidade de tela) e a unidade do modelo, `min`, `max`, `display-name`, `var-name` (nome da variável no modelo), `user-level` (1 básico, 2 avançado), `sim-var` (pode mudar durante a simulação), `random-at-sim-start` (sorteado na partida, 17.1), `constraints`, `group-name`; nos diálogos, `description`, `min-max`, `unit-range`, `show`, `button`, `popup`, `layout-style`, `value-range`, `value-names`, `value-span`, `diagram-index`, `refresh-latency`, `enable` e `disable` (habilitação condicionada).
- `<output>`: saídas observáveis (`ident`, `type`, `unit`, `display-name`, `var-name`, `diagram-index` = posição na lista de grandezas do diagrama de estados, `user-level`).
- `<state>`: variáveis de modo visíveis (por exemplo estado digital esquerdo e direito de uma válvula), com valor inicial.
- `<connector>`: `ident` (nome no modelo), `alias` (número no símbolo), `output-type`, `compat-outputs`, `link-type`, `link-descr`, `warning-open-connector` (aviso de conector aberto, 3.4), `sim-only`, `connect-to`, `default-id`.
- `<galvanic-cluster idents="BP BM"/>`: conectores elétricos ligados galvanicamente dentro do componente (usado para montar nós, detectar curtos e decidir que pares de conectores precisam de caminho para a terra).
- `<voltage-potential-connectors>` e `<voltage-delta-connectors>`: conectores cujo potencial ou cuja diferença de tensão é mostrada.
- `<dialog-controls>` e `<dialog-controls-failure>`: grupos e ordem dos campos no diálogo de propriedades e no de falhas.
- `<eventhandler>`, `<value-display>`, `<flow-dir-display>`: animação (19.4).
- `<enumeration name>` com `<symbol name value>`: enumerações usadas pelos parâmetros (lista completa no início do Anexo A).
- `<condition comp-type mo-names action condition>`: modelos de condição de monitoramento do GRAFCET (12.8). Os seis modelos da referência: cilindro avançando (`%ID%.v [m/s] > 0.001`), recuando (`%ID%.v [m/s] < -0.001`), avançado (`%ID%.x [mm] >= %ID%.x_max [mm]`), recuado (`%ID%.x [mm] <= 0`), no intervalo (`(%ID%.x [mm] >= %1%) * (%ID%.x [mm] <= %2%)`) e válvula na posição (`%ID%.pos = %1%`). `%ID%` é a identificação do componente; `%1%` e `%2%` são os parâmetros do modelo.

### 19.6 Projeto, quadros, bibliotecas, perfis e demais arquivos

- **Projeto** (estrutura confirmada nos modelos de projeto instalados; raiz `<…2>`, GZIP): um único arquivo contém a árvore e todas as páginas.
  - O projeto e cada pasta são `<section type="circuits" name count total-count>` aninhadas, na ordem da árvore.
  - Logo abaixo do nó do projeto vêm as propriedades herdáveis: `basic-length`, `designation-format-strings`, `detailed-designation` (`installation-id`, `circuit-id`, `location-id`), `cross-reference`, seção `drawing-layers`, `<language ident>` (idioma do projeto) e `user-data` (atributos do projeto usados pelo quadro de desenho e pelos relatórios).
  - Cada página é um `<file name="N_nome.circ">` com o conteúdo completo de uma página (19.2 e 19.3). Nas propriedades da página aparecem `name`, `page-number`, `drawing-size` com `landscape` e `auto-size`, `<drawing-frame inherit>` e o atributo `inherit="true"` nos grupos herdados do nó pai.
  - Modelo proposto para o que não aparece nos modelos vazios (configurações de OPC UA, 13.1, tabelas de tradução, opções de arquivamento, réguas de bornes e cabos): elementos próprios no nó do projeto, preservados na leitura de arquivos da referência.
- **Quadro de desenho** (raiz `<…2>`): página com o quadro na camada 0 e campos de texto ligados a atributos do projeto e da página (6.2).
- **Biblioteca de símbolos** (raiz `<…4>`): árvore de `<section type="circuits" name count total-count>` (pastas; `name` é chave de tradução, `count` conta os itens da própria pasta e `total-count` os da subárvore) com itens `<file name="N.circ">`, cada um contendo uma página completa embutida (propriedades com o nome do símbolo, `symbol-graphics`, `circuit-objects` com o componente já parametrizado). Inserir um símbolo da biblioteca copia esse conteúdo para a página.
- **Símbolo avulso** (raiz `<…2>`): propriedades e uma seção `symbol-graphics` com um único símbolo e suas camadas.
- **Perfil** (raiz `<…-profile>`): seções `properties` (título), `ribbon` (estrutura editável da faixa de opções: entidades `ribbon-button`, `ribbon-check-button`, `ribbon-edit-item`, `ribbon-sub-item` com ícone e atalho, e páginas, grupos e ligações a essas entidades), opções (`option`), classes liberadas (`class`) e referências de arquivos (`file-ref` para pastas da instalação e do usuário).
- **Relatórios**: modelos XML de listas (lista de cabos, mapa de cabos, lista de tubos completa e simples, lista de fiação, diagrama de bornes completo e simples, imagem de contatos). Na reescrita, modelos próprios equivalentes (6.8).

### 19.7 Regras de leitura e gravação

**OBRIGATÓRIO**:

1. Gravar em arquivo temporário na mesma pasta e renomear no fim (gravação atômica); com a opção "verificar a gravação" (4.8), reler e comparar antes de renomear.
2. Preservar elementos e atributos desconhecidos (ida e volta sem perda), inclusive os de versões futuras.
3. Números com ponto decimal e cultura invariante; booleanos `true` e `false` (aceitar também `True` e `False` na leitura); cores ARGB `#AARRGGBB`.
4. Textos com prefixo `~` são chaves de tradução; mostrar o texto traduzido e gravar a chave.
5. Ao ler: valores fora da faixa são aceitos e avisados na partida (8.2); classe desconhecida vira símbolo gráfico sem modelo, com aviso, preservando os dados.
6. Compactação GZIP padrão ligada (4.8). Na referência todos os arquivos XML (páginas, projetos, modelos, quadros, símbolos, bibliotecas, tabelas, perfis) são compactados; ler os dois tipos detectando a assinatura GZIP (bytes 1F 8B).
7. Nada no arquivo pode executar código; ao abrir, nenhum recurso externo é baixado (imagens embutidas vêm em Base64).

---

## 20. Biblioteca de componentes

### 20.1 Organização

O Anexo A cataloga **768 classes** em oito grupos, mais as enumerações:

| Grupo | Classes | Subgrupos principais (classes) |
|---|---|---|
| `ET` (eletrotécnica e eletrônica) | 330 | chaves 112, relés 41, sensores 34, fontes 32, semicondutores 29, controladores 19, atuadores e máquinas 19, básicos 15, blocos de regulação 9, E/S 7, CLP 4, grupos 4, proteção 2 |
| `Hyd` (hidráulica) | 171 | válvulas de pressão 46, alimentação 32, bloqueio 21, proporcionais 18, fluxo 16, atuadores 16, sensores 11, direcionais 8, embutidas 2 |
| `Pneu` (pneumática) | 152 | bloqueio 24, alimentação 22, pressão 22, atuadores 17, grupos de válvulas 16, sensores 13, vácuo 9, fluxo 9, direcionais 6, proporcionais 5, terminal de válvulas 4, direcionais normalmente fechadas 3, interface 2 |
| `Digital` | 70 | componentes elétricos digitais 38, blocos de função do módulo lógico 30, multipinos 2 |
| `Automotive` | 29 | chaves 12, animações 6, unidades de controle 4, atuadores 4, sensores 2, diversos 1 |
| `Mech` | 7 | régua de distância e chaves de came 4, componentes rotacionais 2, translacional 1 |
| `Grafcet` | 6 | etapa, transição, ação, sincronização, GRAFCET parcial, multipinos |
| `Animations` | 3 | módulos de esteira |

As válvulas direcionais aparecem em poucas classes porque são **configuráveis** (5.7): uma classe para cada número de vias, com posições, centros e acionamentos escolhidos no editor.

### 20.2 Como usar o Anexo A

- Cada classe traz: nome exibido, identificador (o mesmo gravado em `object-ref`, 19.3), nome em inglês, domínios, símbolos da biblioteca em que aparece (com a pasta), conectores (nome no modelo e número no símbolo), tabela de parâmetros (identificador, rótulo, tipo, unidades de tela e do modelo, padrão, mínimo, máximo, notas), saídas (com o índice no diagrama de estados), modelos e parâmetros de falha, e sons.
- Notas da tabela: "parâmetro de simulação" (vai para o modelo), "controle deslizante em simulação" (ajustável durante a simulação, 8.5), "entrada externa" (pode ser escrito por OPC, GRAFCET ou controle de jogo), "avançado" (nível de usuário 2), "só edição", "variável `x`" (nome no modelo).
- Os padrões do Anexo A são os valores que um componente novo recebe e são **OBRIGATÓRIOS** para a equivalência funcional; as equações vêm das seções 14 a 17.
- Os rótulos em português podem ser reescritos (regra 3 de 0.2). Identificadores com código de produto aparecem mascarados com reticências.

### 20.3 Núcleo mínimo da primeira versão

**OBRIGATÓRIO** na primeira versão (as demais classes são RECOMENDADAS ou OPCIONAIS):

- **Pneumática**: fonte de ar e compressor, unidade de tratamento, reservatório, regulador de pressão, válvulas de alívio e de sequência, válvulas direcionais configuráveis de 2 a 5 vias (acionamentos manual, mecânico, pneumático e por solenoide, retorno por mola e por pilotagem), válvula de retenção, alternadora (OU), de simultaneidade (E), de escape rápido, válvula de fluxo e de fluxo unidirecional, temporizador pneumático, contador pneumático, cilindros de simples e de dupla ação (com amortecimento e régua de distância), motor e atuador semi-rotativo, silenciador, bujão, distribuidor, manômetro, pressostato, conversor pneumático-elétrico, gerador de vácuo e ventosa.
- **Hidráulica**: grupo de acionamento e grupo simplificado, bomba fixa, tanque, válvulas de alívio direta e pilotada, redutora, de sequência, de fluxo e de fluxo com compensação, retenção e retenção pilotada, direcionais configuráveis 4/2 e 4/3 com os centros usuais, cilindros de dupla ação, motor hidráulico, acumulador, manômetro, medidor de vazão, mangueira e distribuidor.
- **Elétrica**: fonte de 24 V, potenciais 24 V e 0 V, botões e chaves, fins de curso, sensores de proximidade, relés comuns, temporizados e contador, contatos, solenoides de válvula, lâmpada, sinalizador sonoro, resistor, capacitor, indutor, potenciômetro, diodo, LED, transistor NPN e PNP, voltímetro, amperímetro, fusível, motor DC simples.
- **Digital**: portas, flip-flops RS, D, JK e T, módulo lógico com entradas, saídas e todos os blocos de 17.2.
- **GRAFCET**: todos os elementos e o componente CLP-GRAFCET (12).
- **Instrumentos virtuais**, diagrama de estados e osciloscópio (9).

### 20.4 Desenho dos símbolos

- Desenhar todos os símbolos do zero conforme ISO 1219-1 (fluídica), IEC 60617 (elétrica), IEC 60848 (GRAFCET) e convenções usuais de eletrônica digital.
- Designações de conectores usuais: pneumática numerada (1 alimentação, 2 e 4 utilização, 3 e 5 escape, 12 e 14 pilotagem); hidráulica por letras (P, T, A, B, X, Y, L); contatos com numeração de bornes (13 e 14 fechador, 21 e 22 abridor, 11, 12 e 14 comutador, A1 e A2 bobina).
- Manter o **nome do conector no modelo** igual ao do Anexo A (`connector ident`), para que circuitos importados se liguem certo.
- Cada símbolo animado declara camadas com os nomes que as regras da classe usam (19.4); dimensões múltiplas do módulo M (válvulas com caixas de 4 M).

---

## 21. Testes de aceitação

Os testes abaixo usam os padrões do Anexo A e da seção 3, salvo indicação. Tolerância padrão: 0,5 % nos valores numéricos e um intervalo de saída (1 ms) nos instantes, salvo indicação. Testes marcados "Modelo proposto" verificam as formulações propostas neste documento, não um resultado medido no programa de referência.

### 21.1 Conversões e constantes

| Entrada | Resultado esperado |
|---|---|
| Fonte de ar entregando 1 g/s | Conector mostra −1 g/s, ou −46,41 l/min (fator 46,405, 3.2) |
| Pressão absoluta de 700 000 Pa com pressão atmosférica de 1000 hPa | Tela mostra 6 bar |
| Vazão nominal q_nN de 60 l/min (b = 0,4) | C = 0,2408 l/(s·bar) (fator 249,2, 14.2) |
| Silenciador com 2050 l/min | C = 5,328 l/(s·bar) (fator 384,76) |
| Resistência hidráulica de 1 bar·min²/l² | 3,6·10¹⁴ Pa·s²/m⁶ |
| Vazamento hidráulico de 1 l/(min·bar) | 1,6667·10⁻¹⁰ m³/(s·Pa) |
| Vazamento pneumático de 1 l/(min·bar) | 2,155·10⁻¹⁰ kg/(s·Pa) |
| Módulo de compressibilidade gravado 18000000 hPa | 1,8·10⁹ Pa |

### 21.2 Formação de pressão pneumática

- Montagem: fonte de ar com pressão de trabalho 2 MPa, vazão máxima 4,6405 l/min (0,1 g/s) e volume 0,001 l, ligada a um bujão. Pelo Modelo proposto de 14.3, o nó tem 10⁻⁶ m³.
- Esperado: `dp/dt = 8 442 720 Pa/s` enquanto a vazão é máxima; 1,99 MPa (relativa) em 0,2357 s; 2 MPa em 0,237 s (ideal 0,2369 s); depois a pressão fica em 2 MPa (± 1 kPa) com vazão nula. Constante de tempo final da regulação (Modelo proposto): 1,18 ms.
- Variante: com o volume padrão da fonte (0,1 l), o tempo até 1,99 MPa passa a 23,57 s.

### 21.3 Formação de pressão hidráulica

- Montagem: grupo simplificado com vazão 0,1 l/min e pressão máxima 6 MPa, saída ligada a um bujão; módulo de compressibilidade 1,4·10⁹ Pa; nó de 10⁻⁴ m³.
- Esperado: `dp/dt = 2,3333·10⁷ Pa/s`; 5,99 MPa em 0,257 s (ideal sem regulação: 6 MPa em 0,2571 s). Com o Modelo proposto (faixa de regulação de 0,5 %), 5,99 MPa em 0,2573 s e 6 MPa (exibição com duas casas) logo depois. A referência mostra 6 MPa só por volta de 0,306 s, por causa do seu limitador interno; aceitar qualquer aproximação monotônica que atinja 6,00 MPa (exibido) até 0,31 s.
- Com 1,8·10⁹ Pa, os tempos se reduzem na proporção 1,4/1,8.

### 21.4 Cilindros

| Caso | Esperado |
|---|---|
| Cilindro pneumático padrão (êmbolo 20 mm, haste 8 mm) | Área do êmbolo 3,1416 cm², área anular 2,6389 cm² |
| Força estática a 6 bar | Avanço 188,5 N; recuo 158,3 N |
| Cilindro hidráulico padrão (16 mm, haste 10 mm) | 2,0106 cm² e 1,2252 cm² |
| Força estática a 6 MPa | Avanço 1206,4 N; recuo 735,1 N |
| Grupo simplificado de 2 l/min e válvula 4/2 ligados ao cilindro hidráulico padrão (curso 200 mm) | Velocidade de avanço 0,1658 m/s, avanço completo em 1,21 s ± 5 % (atrito e compressibilidade); recuo 0,2721 m/s, 0,74 s ± 5 % |
| Êmbolo atinge o batente | Velocidade zero no instante do evento, mudança de estado registrada (para "simular até mudança de estado") |
| Massa parada com força motriz abaixo do atrito estático | Permanece parada (aderência), sem deriva de posição acima de 10⁻⁶ m em 10 s |

### 21.5 Comutação de válvulas

- Válvula 5/2 com solenoide e retorno por mola (`onDelay` 20 ms, `offDelay` 30 ms), solenoide alimentado em t = 1 s e desligado em t = 2 s.
- Esperado: posição do carretel (variável de animação) sobe linearmente de 0 a 1 entre 1,000 s e 1,020 s e desce entre 2,000 s e 2,030 s; mudanças de estado em 1,000 s e 2,000 s.
- Mola com força menor que a força mínima de comutação: a válvula **não** volta ao desligar o solenoide (14.7).
- Válvula com acionamento manual e trava: clique alterna e mantém; Shift+clique em botão com retorno mantém acionado até clique simples (8.5).

### 21.6 Relés e temporizadores

| Caso | Esperado |
|---|---|
| Bobina de relé com dados nominais (24 V, 1,5 W) a 24 V | R = 384 Ω, i = 62,5 mA; atraca 10 ms depois de energizar; solta 8 ms depois de desligar |
| Mesma bobina com tensão subindo devagar | Atraca ao passar de 16,8 V (70 %); solta ao cair abaixo de 7,2 V (30 %) |
| Relé da biblioteca geral (550 Ω, 20 V) a 24 V | i = 43,6 mA; energizado. A 19 V: não energiza |
| Relé com retardo na ligação (5 s) | Contato fecha 5 s depois de energizar; energia cortada aos 3 s reinicia a contagem |
| Relé contador (5) | Atraca no 5º pulso entre A1 e A2; tensão em R1 e R2 zera |
| Contatos fechador e abridor do mesmo rótulo | Comutam juntos no instante da atracação |
| Solenoide de válvula (90 Ω) a 24 V | i = 266,7 mA |

### 21.7 Limiares digitais e de CLP

| Caso | Esperado |
|---|---|
| Porta TTL com entrada a 0,7 V e a 2,1 V | Lida como baixa e como alta |
| Saída TTL alta (5 V, 60 Ω) com carga de 1 kΩ para o terra | 4,717 V |
| Entrada do módulo lógico a 10,5 V e a 9,5 V | Alta e baixa |
| Saída do módulo lógico alta | 24 V no terminal |
| Entrada do CLP-GRAFCET a 17 V e a 16,9 V | 1 e 0 |
| Flip-flop RS com S e R altos soltos no mesmo instante, 20 partidas | Os dois resultados aparecem pelo menos uma vez (sorteio de `T_var`, 17.1) |
| Comparador com valor nominal 5 V e histerese 1 V | Liga em 5,5 V subindo, desliga em 4,5 V descendo |

### 21.8 Estimativa do motor DC de ímã permanente

- Placa: 220 V, 1,8 A, 0,3 kW, 2000 1/min, n0/n_N = 1,1; fixos C_m = 0,01 N·m e J = 0,001 kg·m².
- Esperado: k = 0,937941 V·s/rad, R_a = 13,0878 Ω, B_m = 0,00117408 N·m·s/rad (os mesmos valores gravados como padrão na classe).
- Simulação a 220 V: com torque de carga igual a P_N/ω_N = 1,4324 N·m, rotação 2000 1/min e corrente 1,8 A; em vazio, 2200 1/min e 0,299 A.
- Motor de excitação independente com campo de 220 V e 0,3 A: R_f = 733,333 Ω e L_af = 3,12647 H.
- Motor assíncrono padrão (1350 1/min, 50 Hz): 2 pares de polos (P = 4 polos), escorregamento nominal 0,1.

### 21.9 Viscosidade do óleo (Walther)

Com 22 mm²/s a 40 °C e 4,4 mm²/s a 100 °C: A = 9,3932, B = 3,7107; ν(20 °C) = 53,3 mm²/s; ν(40 °C) = 22,0 mm²/s; ν(60 °C) = 11,26 mm²/s.

### 21.10 Proteções

| Caso (Modelo proposto, 16.3 e 16.5) | Esperado |
|---|---|
| Fusível M de 5 A (t1 = 0,02 s, fator 1,5): expoente da curva | β = −6,3785 |
| Fusível a 15 A, 25 A, 50 A constantes | Dispara em 43,3 s, 1,66 s e 0,02 s |
| Fusível a 7,5 A | Dispara em 3600 s |
| Fusível a 5 A | Não dispara |
| Disjuntor B de 4 A, ponto térmico 2·I_N em 30 s, 80 °C, ambiente 20 °C | θ_N = 46,99 K, τ = 78,0 s; dispara em 30 s a 8 A, 65,4 s a 6 A, 17,8 s a 10 A; magnético instantâneo a 12 A |
| Disjuntor de motor de 0,5 A | τ = 117,5 s; dispara em 120 s a 0,75 A, 52,4 s a 1 A, 20,5 s a 1,5 A; magnético a 3,6 A |
| Dispositivo diferencial de 30 mA, rede de 230 V | Pessoa (1000 Ω) entre a fase protegida e o terra: fuga de 230 mA, dispara. Resistor de 11,5 kΩ no lugar da pessoa: fuga de 20 mA, não dispara |

### 21.11 Semicondutores, lâmpadas e resistores especiais

| Caso | Esperado |
|---|---|
| Diodo padrão: n·V_T | 0,048583 V |
| Diodo padrão com 0,6 V, 0,7 V e 0,8 V nos terminais | 1,62 mA; 12,6 mA; 93,3 mA |
| NTC (Steinhart-Hart pelos quatro pontos) | a = 1,32873·10⁻³, b = 2,22173·10⁻⁴, c = 1,60513·10⁻⁶, d = 5,2598·10⁻⁸; R(20 °C) = 5855 Ω; R(22 °C) = 5359,9 Ω; R(25 °C) = 4703,6 Ω; R(60 °C) = 1191,8 Ω (sem aquecimento próprio) |
| Lâmpada universal 12 V e 5 W a 12 V | Quente: 28,8 Ω e 0,4167 A; fria (relação 0,1): 2,88 Ω, pico de 4,17 A na ligação |
| Lâmpada da biblioteca geral a 24 V | 124 mA, acesa; a 4,9 V apagada |

### 21.12 Controladores e amplificador operacional

| Caso | Esperado |
|---|---|
| Amplificador inversor (R1 = 10 kΩ, R2 = 100 kΩ, padrões da página de ajuda) com 0,5 V na entrada | Saída −5,00 V |
| Mesmo circuito com 2 V | Saída saturada perto de −12,45 V (83 % de −15 V); com 1,5 V negativo na entrada, perto de +13,8 V (92 % de 15 V) |
| PT1 (T = 0,01 s, K_P = 1) com degrau de 1 V | 0,632 V em 10 ms |
| Placa de valores de ajuste, W1 = 2 V, W2 = 8 V, R1 = 0,5 s/V | Rampa de 2 V a 8 V em 3 s |
| Elemento de regulação com A1 = +15 V e A2 = −10 V | Faixa de ±10 V (da referência); com o Modelo proposto de 16.10, saída limitada a ±9 V (faixa vezes o rendimento 0,9) |

### 21.13 GRAFCET

1. **Contador**: etapa inicial 0; transição `RE -S1` para a etapa 1; etapa 1 com ação memorizada na ativação `C := C + 1`; transição `1` (sempre verdadeira) da etapa 1 para a 0; transição `[C >= 3]` da etapa 0 para a etapa 2, que tem ação contínua `H1`. Esperado: depois do terceiro acionamento de -S1, a etapa 2 fica ativa no mesmo instante, `C = 3`, `H1 = 1`. A etapa 1 nunca aparece ativa numa amostra de saída (evolução fugaz) e uma ação contínua posta nela nunca vale 1.
2. **Retardo**: da etapa 2 para a etapa 3 com a transição `2s/X2`. Esperado: `H1` dura 2 s ± 1 ms.
3. **Forçamento**: ordem `G1 {INIT}` numa etapa de outro parcial repõe a situação inicial do parcial 1 enquanto ativa.
4. **Monitoramento**: ação com condição `-1A1.v [m/s] > 0.001` e tolerância de 1 s com a válvula de fluxo fechada: amarela imediatamente, vermelha após 1 s, simulação pausada.
5. **Modo observação**: ação que aciona `-S2` não muda o circuito; em modo controle, muda.

### 21.14 Módulo lógico e componentes digitais

| Caso | Esperado |
|---|---|
| Retardo na ligação (3 s), Trg alto por 2 s e depois por 4 s | Q fica baixo no primeiro pulso; no segundo, sobe 3 s após a borda e desce com Trg |
| Retardo no desligamento (3 s) | Q desce 3 s depois da descida de Trg |
| Contador crescente (5) | Q sobe na quinta borda de Cnt; R zera e bloqueia |
| Gatilho de frequência (6 Hz, 2 Hz, 5 s) com 7 Hz | Q sobe ao fim do primeiro intervalo de medição (5 s); com 1 Hz depois, desce ao fim do intervalo seguinte |
| Temporizador (10 s, 30 s, repetir 60 s), Modelo proposto | Q alto de 10 a 30 s, de 70 a 90 s, e assim por diante |
| Gerador simétrico (0,5 s) com En alto | Q alterna a cada 0,5 s |
| Monoestável (10 ms, não redisparável) com dois pulsos a 4 ms um do outro | Um único pulso de saída de 10 ms |
| Contador de 4 bits | Conta de 0 a 15 e volta a 0 |

### 21.15 Interface e arquivos

1. Gravar, fechar e reabrir uma página com componentes de todos os domínios: o arquivo relido é igual ao gravado (comparação de objetos, inclusive atributos desconhecidos preservados).
2. Abrir uma página com uma classe desconhecida: símbolo aparece sem modelo, com aviso; gravar de novo preserva os dados.
3. Conector pneumático livre gera o aviso de conector aberto e se comporta como escape (3.4); conector hidráulico livre fica fechado.
4. Rótulo de bobina sem contato correspondente gera aviso de rótulo sem par (3.5).
5. Desfazer e refazer 50 operações seguidas restauram o desenho exatamente (5.15).
6. Parar a simulação devolve chaves e válvulas à posição normal e preserva o valor deixado nos componentes de ajuste (8.6).
7. Câmera lenta 10: um segundo simulado dura 10 s de relógio ± 2 %.

### 21.16 Desempenho

- Circuito eletropneumático de 100 componentes com quatro cilindros em sequência: 100 % do tempo real sustentado num PC comum (8.3, 18.5).
- Abertura de uma página de 300 componentes em menos de 2 s; construção do modelo em menos de 3 s.

---

## 22. Itens em aberto e fora do escopo

### 22.1 Divergências entre fontes do programa de referência

| Item | Ajuda | Metadados ou arquivo | Decisão |
|---|---|---|---|
| Forças de comutação de válvulas | 25 N e 30 N | 70 N e 100 N | Usar os metadados (padrões das classes) |
| Orifício da válvula de alívio pilotada | 10 bar·min²/l² | 55 bar·min²/l² | Usar os metadados |
| Módulo de compressibilidade | 1,4·10⁹ Pa | 1,8·10⁹ Pa no arquivo de página | Ler da página; testes com 1,4·10⁹ Pa |
| Condutância do silenciador | C = 5,47 | 2050 l/min, ou seja C = 5,328 | Usar o valor armazenado |
| Amplificador operacional | ganho 200 000, ±15 V | ganho 10 000, ±12 V | Padrões de cada classe (16.7) |
| Densidade do óleo | 870 kg/m³ | 865 kg/m³ | Usar o arquivo |
| Valores internos das máquinas AC | não se aplica | gravados com placa diferente da padrão | Sempre recalcular (16.9) |

### 22.2 Comportamentos não confirmados

Todas as formulações marcadas "Modelo proposto" nas seções 8 a 21 devem ser revistas pela equipe com ensaios próprios. As mais sensíveis para o usuário:

- regulação das fontes e grupos de acionamento perto da pressão nominal (14.4, 15.4);
- regras automáticas de atrito e massa dos cilindros e o amortecimento de fim de curso (14.10);
- semântica de "Avançar" e "Retroceder" (8.1);
- numeração de `grafcet-mode` (19.2) e armazenamento das derivações em T (19.3);
- estimativa das máquinas AC (16.9): a referência combina heurísticas e simulações dinâmicas não documentadas;
- modelos térmicos de disjuntores e o dano acumulado do fusível (16.3, 16.5);
- limiares de cor das linhas (8.7).

### 22.3 Fora do escopo

- Licenciamento (dongle, licença em software, conta online) e mensagens de sala de aula ligadas a licenças.
- Conteúdo didático do programa de referência: circuitos de exemplo, vídeos, ilustrações, apresentações, textos de ajuda, sons e ícones. A reescrita deve produzir o seu próprio, se desejar.
- Protocolo do módulo de E/S USB do fabricante (13.4) e o mouse 3D; manter só a interface genérica de E/S.
- Biblioteca de modelos cifrada do programa de referência: não foi e não deve ser aberta.
- OPC clássico e DDE (13.3): OPCIONAIS, tecnologias legadas.
- Funções de CAD elétrico avançadas (6.4 a 6.8): RECOMENDADAS, não necessárias para a simulação.
- Componentes automotivos e animações (17.4): OPCIONAIS na primeira versão.
