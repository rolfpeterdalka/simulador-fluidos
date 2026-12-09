# Etapa 4: inventário e ordem

Levantamento feito em 2026-12-08, depois da etapa 3. A etapa cobre os recursos RECOMENDADOS e OPCIONAIS e as classes fora do núcleo mínimo (20.3). Entram também os itens OBRIGATÓRIOS que ficaram fora do escopo da etapa 3: a seção 6 inteira ficou para cá, e a 4.9 e partes da 4.3 ainda faltam.

Cada passo termina com testes, decisões em `docs/decisoes.md` e `docs/arquitetura.md` atualizada. O relatório vem no fim da etapa.

## Situação de partida

- Núcleo: 284 das 633 classes do Anexo A (ids únicos). As 6 do GRAFCET são da interface. Todo o núcleo mínimo está registrado.
- Faixa de opções: 43 comandos de `ribbon/layout.ts` ainda sem implementação (a faixa os esconde).

## Passos

### 4.1 Lacunas obrigatórias da interface

- [x] Unidades de exibição (4.9, D113): diálogo por grandeza, usado nos valores, nos instrumentos e nos diálogos (Biblioteca > Unidades).
- [x] Localizar símbolo, F3 (4.3, D114).
- [x] Bibliotecas do usuário (4.3, D114): criar, abrir, renomear, fechar, ordenar; copiar, colar e excluir símbolos e subcircuitos; subpastas; pastas de símbolos do disco; cadeado nas que não se editam; "Salvar como biblioteca de símbolos".
- [x] Biblioteca (4.3, D114): tamanho dos ícones, busca aproximada, menu de contexto (modo de vista, expandir e recolher tudo).
- [x] Janelas (4.1, 4.2, D115): nova janela da mesma página, fechar todas, organizar, lista de janelas e visão geral.

### 4.2 Documento impresso (6.1, 6.2, 6.3, 6.10, 6.11)

- [x] Tamanho do desenho (formatos A e carta, orientação, livre) e módulo M (D116).
- [x] Quadro de desenho: arquivo de quadro, herança pelo projeto, editor em etapas (tamanho, bordas, divisões, carimbo com atributos, posição) (D116).
- [x] Divisões de página (Shift+D), bordas de página e réguas (Vista > Auxílios) (D116). O ajuste com o mouse depende do modo especialista, ligado pelos perfis (passo 11).
- [x] Exportar a página em PNG, SVG e PDF (6.11, OBRIGATÓRIO), e também JPEG, BMP, TIFF, GIF e WMF, com resolução, profundidade de cor, fundo transparente, grade e cancelamento da imagem grande (D117). DXF e links de referência cruzada ficam com o CAD elétrico.
- [x] Imprimir com pré-visualização, escolha das páginas, cópias, escala dividida em folhas e margens lembradas (6.10, OBRIGATÓRIO), impressora e propriedades no desktop e impressão em arquivo PDF (D117).

### 4.3 Retorno da simulação (RECOMENDADO)

- [x] Sentido do fluxo e animação de esteira (8.7, D118).
- [x] Setas de referência dos instrumentos elétricos (8.7, D118).
- [x] Sons próprios por categoria, com as opções da página Som (8.7, 4.8, D118).
- [x] Progresso da construção do modelo com cancelamento (8.1, D118).
- [x] Menu com as posições do seletor (8.5, D118). O seletor de 3 posições entra no núcleo com as classes elétricas (4.4).
- [x] Controle de jogo nos parâmetros ajustáveis (8.5, D118).
- [x] Registro de tentativas e tempo do reparo (11.3, OPCIONAL, D118).

### 4.4 Classes fora do núcleo mínimo

Por domínio, cada classe com o modelo, o símbolo, as falhas do Anexo A e os testes de 21 que a citam.

Andamento: depois da parte elétrica, o núcleo tem 448 das 633 classes (faltam 15 elétricas, todas ligadas a fluidos); com a digital, 456. Com a pneumática completa, faltam 106: 71 hidráulicas, 29 automotivas e 6 de mecânica e animações. Todas as 71 hidráulicas estão feitas (D131 a D134), as 29 automotivas (D135) e as 6 de mecânica e animações (D136): todas as classes do catálogo estão no núcleo, menos as 6 do GRAFCET, que o interpretador próprio executa.

- [x] Elétrica: máquinas (CC de ímã permanente com a estimativa de 21.8, série, derivação, independente, universal, capacitor, assíncronas, síncronas, alternador), rede trifásica (L1, L2, L3, N, PE, PEN), transformadores, proteções (disjuntores, DR, relé de proteção do motor, relé de segurança, chaves térmicas, 21.10), resistores especiais (NTC, PTC, LDR, VDR) e lâmpada de dois filamentos (21.11), semicondutores (zener, tiristor, triac, diac, JFET, MOSFET, UJT, fotodiodo, optoacopladores), amplificador operacional, controladores e blocos de regulação (21.12), geradores de sinal e de valor de referência, instrumentos (ohmímetro, wattímetros, medidor de energia, fator de potência, cronômetro), sensores analógicos, chaves com trepidação, de vários estágios e de came, relés de corrente alternada, de impulso, pisca e limpador. Elementos de regulação e de diagrama de blocos, cartões (comparador, PID, controlador de estados, amplificadores proporcionais), softstarter, portas de E/S externa (só o lado elétrico), painéis da bancada e E/S do GRAFCET sem alimentação (D119, D120, D121).
  - Feito depois, com as classes fluidas: metades elétricas dos sensores, conversores de sinal, solenoide de válvula contínua e acoplamento analógico pelos rótulos (D125); régua potenciométrica e transmissor de posição (D126). Ficaram com as classes fluidas e digitais, porque dependem delas: as metades elétricas dos sensores de vazão, de pressão e de posição e do transmissor de posição, os conversores de sinal (`SignalConverter`, `SignalConverter2`), o contato da válvula de solenoide contínua e o acoplamento analógico pelos rótulos (as válvulas proporcionais recebendo as correntes dos amplificadores).
- [x] Digital: meio somador, somador completo e de 4 bits, registradores de deslocamento, chave hexadecimal, mostradores de 7 segmentos. (D122)
- [x] Pneumática: proporcionais (MPYE, regulador, sensores), músculo, cilindros de várias posições e telescópico, grupos de válvulas (temporizadores, sequenciador, bimanual, amplificadores), vácuo, unidades de conservação 02 e 03, válvula de partida, separador.
  - Feito: alternadora e simultaneidade triplas, reguladora dupla, temporizadoras de grupo, 3/2 desviadoras, amplificadores de baixa pressão, bloco bimanual, terminal de válvulas (válvula avulsa, discos J e M, placas de fim) e bloco com função de segurança (D123). Unidades de tratamento 02 e 03, válvula de partida, separador de sistemas, ejetor com expulsor, válvula de vácuo, válvula de eficiência, ventosa FS4 e chave de vácuo (D124). Acoplamento analógico pelos rótulos: sensores analógicos de pressão e de vazão, sensores com display (1A1D, 2D, vazão 1A2D e o hidráulico 1A2D) com as metades elétricas, conversores de sinal, solenoide com controle de posição e válvula 5/3 proporcional (D125). Atuadores de várias posições (2x a 5x, êmbolo livre e FS4), telescópico, músculos (sozinho e com um ou dois cilindros), semi-rotativo 2, motor com exaustão intermediária, reguladora proporcional e sensor de baixa pressão (D127). Módulos passo a passo A e B (01 e FS4) e sequenciador compacto (D128). Todas as classes pneumáticas do catálogo estão no núcleo. Na verificação antes da hidráulica, as classes de id mascarado passaram a abrir com o símbolo próprio e a simular no editor (D129).
- [x] Hidráulica: proporcionais e válvulas de bloco LS, compensadores, cartuchos, contrabalanço, divisores de vazão, bombas variáveis e LS, direção hidráulica e joystick de pilotagem, intensificador, cilindros de dupla função, sensores.
  - Feito: compensadoras de 2 vias e LS, cartuchos, contrabalanço, prioritária LS, alívios balanceado, bidirecional e anticavitação, redutora de 3 vias pilotada, retenções com dreno e geminadas, alternadora, simultaneidade, válvula de descarga e divisoras de fluxo (D131). Solenoides de 2/2 vias, 4/3 proporcionais e de controle, estrangulador, alívios e redutoras proporcionais, alavanca 6/3, bloco LS e joystick de pilotagem com controles deslizantes; o amplificador proporcional passa a corrente relativa pelo rótulo (D132). O teste de fumaça pegou duas válvulas com pressão interna algébrica que não convergiam com as saídas fechadas: viraram estados com a compliância de uma câmara de 1 cm³.
  - Feito também: cilindros de dupla função, unidades de carga, intensificador, motor com sensor óptico, medidores de vazão de engrenagens, semi-rotativo hidráulico e termômetro (D133). Bomba variável e proporcional, bomba/motor reversível, bombas de palhetas pilotadas, grupos Load Sensing, bomba de óleo de dois estágios, bloco de bomba FS4, acumulador com bloco de segurança, bomba de pistão pneumática, bomba de retorno dupla e direção hidráulica (D134). Todas as classes hidráulicas do catálogo estão no núcleo.
- [x] Mecânica e animações: componentes rotacionais, junta rígida, esteiras. (D136)
- [x] Automotiva (17.4): chaves, unidade proporcional, motor de partida, motores do limpador, alternador, sensores Hall e indutivo, PWM, controle da pressão do óleo, ABS, freios a disco e a tambor, cilindros mestres e o carro. (D135)

### 4.5 Edição (RECOMENDADO)

- [x] Verificação em segundo plano e dica de aviso (4.7); dica de propriedades. (D140)
- [x] Conexão automática (5.4, Shift+A). (D139)
- [x] Camadas, encaixes e a faixa Seleção (5.10, 4.2). (D137, D138)
- [x] Cotas (5.13) e hachura (5.11). (D141)
- [x] Páginas recomendadas das opções (4.8): Pastas, Aparência, Aparência do projeto, Referências cruzadas, Textos, Cotas, Camadas, Som. (D142; "NA atuado como NF" e as fontes de borne, cabo e referência cruzada são aplicados na 4.6)

### 4.6 CAD elétrico (RECOMENDADO, seção 6)

Modelo proposto (D143): classes próprias de documentação `Cad.*` (grupo "Cad"), fora do Anexo A e do núcleo. Ficam no catálogo à parte (`docClasses`), com símbolos desenhados do zero (família `cad`) e pasta "Documentação" na biblioteca. Na simulação, interrupções de mesmo tipo e identificação viram um nó só, e os dois lados do borne são o mesmo nó. As referências cruzadas são grupos com `<cross-reference>` (6.4). Réguas de bornes e cabos são elementos próprios no nó do projeto (19.6). Ordem de trabalho:

1. Classes `Cad.*`, família de símbolos, biblioteca e simulação.
2. Interrupções e potenciais (pares, "somente livres", posição do par, renomear ligados, inserção em série).
3. Referências cruzadas (criar da seleção, diálogo, texto do alvo no formato das opções, saltar, gerenciar) e a verificação 2.
4. Linhas de condução e linhas de potencial (L1, L2, L3, N, PE, +24 V, 0 V).
5. Bornes, réguas e pontes; verificações 14, 15 e 17.
6. Cabos e chicotes; verificação 16.
7. Imagens de contatos (Shift+I), numeração de caminhos de corrente (N), ligação mecânica, decoração dos contatos e "NA atuado como NF".
8. Verificações 18 a 21.
9. Tabelas; relatórios; diagrama funcional; importar DXF.

- [x] Referências cruzadas, interrupções e potenciais, com as verificações 14 a 19 (6.4, 5.14). (D143, D145)
- [x] Linhas de condução (6.5). (D143)
- [x] Potenciais com renomear ligados, bornes e réguas, cabos, imagens de contatos, numeração de caminhos de corrente, ligação mecânica tracejada e decoração automática dos contatos (6.6, 10.4, 10.5). (D143, D144)
- [x] Tabelas e relatórios (6.7, 6.8). (D146, D147)
- [x] Diagrama funcional (6.9). (D148)
- [x] Importar DXF (6.11). (D149)
- [x] Verificações 20 e 21 no F6 (saídas ligadas entre si, laço digital). (D145)

### 4.7 Personalização e ajuda

- [x] Gerenciador de modelos (7.3); arquivos de quadro e de símbolo (19.1). (D155, D156)
- [x] Modo de configuração e perfis (7.1, 7.2); faixa personalizável (4.2). (D150, D151)
- [x] Janelas laterais flutuantes e ocultação automática (4.5). (D152)
- [x] Ajuda própria, F1 contextual e Sobre (7.5). (D153, D154)

### 4.8 Comunicação externa e opcionais

- [x] OPC UA servidor e cliente (13.1, 13.2, D162): node-opcua autorizado; descrição em `docs/opc-ua.md`.
- [x] Módulo de E/S por protocolo aberto (13.4) e mouse 3D (13.5). (D157, D159; `docs/protocolo-es.md`; sem placa real para conferir, testado com um módulo simulado)
- [x] Material didático próprio (7.4): descrições de componentes, circuitos de exercício, apresentações. (D160, D161)
- [x] Tecnologias ativas (1.4) e edição só de desenho. (D158)
- [x] Formatos antigos e secundários: `.ct` e `.shw` lidos; `.tbl` não, estrutura não documentada. (D161)

Fora da etapa: licenças e mensagens em sala de aula (7.6, a especificação recomenda deixar para depois), OPC clássico e DDE (13.3, tecnologias antigas do Windows).
