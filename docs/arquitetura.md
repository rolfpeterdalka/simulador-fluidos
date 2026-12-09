# Arquitetura

O programa é dividido em camadas pequenas. Cada camada só conhece as de baixo, e cada mudança comum fica num lugar só.

```
aplicativo de desktop (Electron, D112)           apps/desktop/electron
   │  processo principal: janela, arquivos, app://
   │  ponte sfDesktop (preload) ─────────────►   apps/desktop/src/desktop
interface (React, etapa 3)                       apps/desktop
   │  editor: cena, vista, seleção, ferramentas  @sf/editor
   │  símbolos: desenho e animação               @sf/symbols
   │  documento: páginas, objetos, desfazer      @sf/document
   │  catálogo e unidades                        @sf/catalog, @sf/units
   │  descrição do circuito (JSON) ──────────►   @sf/sim  (Web Worker)
   ▼
núcleo em WebAssembly                            core/wasm        interface C
   │  montagem: classe -> modelo, nós, redes     core/assembly
   │  modelos de componentes                     core/models
   │  sistema, eventos, execução, saídas         core/system
   ▼
integrador de DAE (BDF, Newton, LU esparsa)      core/solver
```

## Núcleo (Rust)

| Crate | Responsabilidade | Conhece |
|---|---|---|
| `core/solver` | Integra `F(t, z, ż) = 0`: BDF de ordem 1 a 5, Newton com LU esparsa, cruzamentos de zero, estado inicial consistente. | só o trait `Dae` |
| `core/system` | Trait `Model` dos componentes; `Builder` liga componentes a nós e monta o padrão do jacobiano; `System` implementa `Dae`; `Runner` faz partida, eventos, comandos, saídas (o registro no intervalo de saída e a sonda rápida dos osciloscópios, com buffer próprio e passo máximo próprio), passo único e instantâneos. | solver |
| `core/models` | Os modelos: um módulo por domínio (`pneumatic`, `hydraulic`, `electric`, `digital` para os circuitos integrados com pinos elétricos, `logic` para o módulo lógico de blocos e o CLP-GRAFCET em `logic/plc.rs`), um arquivo por família de componentes, leis compartilhadas em arquivos próprios (`pneumatic/iso6358.rs`). O que serve a mais de um domínio fica na raiz: `laws` (limites, curvas por pontos), `valve` (válvulas direcionais configuráveis: forças, alvo, percurso do carretel), `directional` (o modelo genérico da válvula direcional; cada domínio dá só a lei do caminho, o `PathLaw`), `piston` (batentes, aderência e sentido de êmbolos), `gauge` (manômetros e pressostatos), `mech` (marcas da régua), `timing` (instantes de evento, o ciclo do módulo lógico e o carretel de duas posições com atrasos, `TimedSpool`), `fault` (`error_mode`, caso da falha, escala linear). | system |
| `core/assembly` | Lê a descrição JSON, cria os modelos pelo registro de classes (`classes/<domínio>.rs`), une as pontas em nós e redes (com as junções declaradas pelas fábricas), aplica as regras de nó (capacitância, valor inicial), os terminadores e os modelos ligados a todo nó do domínio (pressão de vapor hidráulica), e gera o relatório. `classes/valve_config.rs` lê a configuração do editor de válvulas (5.7). | system, models |
| `core/wasm` | Interface C para o navegador: criar, avançar, passo único, até mudança de estado, redefinir, mudar parâmetro, ler amostras, ligar e ler a sonda rápida (`sf_set_probe`, `sf_read_probe`) e avisos. | assembly, system |
| `core/acceptance` | Testes que atravessam vários crates: RC, eventos, aceitação da seção 21 por domínio (`pneumatic.rs`, `hydraulic.rs`, `electric.rs`, `digital.rs`; as classes elétricas fora do núcleo mínimo em `electric_sources.rs`, `electric_semiconductors.rs`, `electric_relays.rs`, `electric_switches.rs`, `electric_meters.rs`, `electric_machines.rs` e `electric_control.rs`; as digitais em `digital_misc.rs`; os grupos pneumáticos em `pneumatic_groups.rs`; alimentação e vácuo em `pneumatic_supply_vacuum.rs`; o acoplamento analógico pelos rótulos em `analog_labels.rs`; os atuadores pneumáticos fora do núcleo mínimo em `pneumatic_actuators.rs`; as válvulas hidráulicas fora do núcleo mínimo em `hydraulic_valves.rs` e as contínuas e de hidráulica móbil em `hydraulic_proportional.rs`; atuadores, motores e sensores hidráulicos em `hydraulic_actuators.rs` e a alimentação hidráulica em `hydraulic_pumps.rs`; as automotivas em `automotive.rs`; mecânica e esteiras em `mech_animations.rs`), o teste de fumaça de todas as classes registradas (`smoke.rs`) e a coerência delas com o catálogo (`catalog.rs`: conectores, padrões, saídas). As utilidades comuns (montar e partir uma descrição, ler saídas, achar cruzamentos) ficam em `src/lib.rs`. | todos |

### Como um componente é escrito

```rust
struct Resistor { domain: Domain }

impl Model for Resistor {
    fn spec(&self) -> Spec {            // conectores, estados, parâmetros, saídas
        Spec::new().port("a", self.domain).port("b", self.domain).param("R", 1.0).output("f")
    }
    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {   // uma vez, para valor e derivada
        let f = (e.port(0) - e.port(1)) / e.param(0);
        e.set_flow(0, f);               // fluxo que ENTRA pelo conector (3.1)
        e.set_flow(1, -f);
    }
}
```

Os métodos opcionais cobrem o resto: `init` (modos e estados iniciais), `roots` (funções de cruzamento), `event` (atualização de modos por fase), `next_time_event` e `outputs`.

A fábrica da classe (em `core/assembly/src/classes/<domínio>.rs`) devolve uma `Instance`: o modelo e o que ele pede à montagem — volume próprio somado a um nó (`with_volume`), conectores do mesmo nó (`with_bridge`) e conectores que, livres, ficam fechados (`closed_when_free`). A estrutura que vem do editor (caixas de válvula, perfis) chega no campo `config` ou nas opções da descrição e é lida pela fábrica.

## Interface (TypeScript)

| Pacote | Responsabilidade |
|---|---|
| `@sf/units` | Tabela de unidades (`catalog/units.json`), conversão para SI, pressão relativa, unidades de exibição. |
| `@sf/catalog` | Classes do Anexo A (`catalog/classes.json`), variantes, nomes próprios das entradas mascaradas. |
| `@sf/document` | Modelo do documento (projeto, páginas, objetos; descrição, número e atributos de página e projeto em `model/attributes.ts`), comandos de edição com desfazer (e grupos de edições), vínculo dos elementos secundários ao principal (`edit/links.ts`, refeito a cada edição), leitura e gravação dos formatos (XML, GZIP, gravação atômica), padrões e convenções das configurações de falha (`model/failures.ts`), árvore do projeto (`model/project.ts`: caminhos, incluir, tirar, mover, Ctrl+setas, renumerar, nomes dos arquivos embutidos) e herança dos grupos de propriedades (`resolveProperties`, `applyGroupChanges` em `model/properties.ts`). |
| `@sf/sim` | Carrega o núcleo WebAssembly e expõe `Simulation` (comandos, amostras, sonda rápida e o quadro do instante atual, `frame`) e `describe` (conectores de um componente configurado); `frameLayout` dá a posição no quadro das saídas, esforços, fluxos e sinais de cada componente; `SampleLog` (`log.ts`) guarda as amostras dos diagramas de estados só quando mudam; `ProbeRing` (`probe.ts`) guarda as linhas recentes da sonda dos osciloscópios e acha o disparo. |
| `@sf/circuit` | Da página ao circuito (8.2): `translate` (componentes com parâmetros em SI, ligações, terminações e linhas com modelo como componentes, potenciais de mesmo nome num nó, prefixo da página em projetos, linhas ideais por página) e `modelValues` (parâmetros de um componente ou `<line>`: SI, opções, configuração de 5.7, correções de faixa e valores ilegíveis); `failureValues` põe a falha da configuração ativa (`error_mode` e parâmetros de falha em SI) e a linha ideal com falha vira o componente de `FAULT_LINE_CLASS`, com o componente do núcleo de cada objeto com falha em `Translation.faulty` (11.1, 11.3); `FrameView` (`view.ts`) leva o quadro da simulação à página: valores dos símbolos, conectores e estado de cada linha (8.7). |
| `@sf/grafcet` | GRAFCET (12) sem interface nem núcleo: léxico (`lexer.ts`), sintaxe e formatação das expressões (`parser.ts`), compilação dos elementos com as variáveis resolvidas por quem chama (`compile.ts`: etapas, transições, ações, parciais, macroetapas, forçamentos e as mensagens das verificações 22 e 23), o motor (`engine.ts`: evolução fugaz, temporizadores, ações, monitoramento, quadro do estado) e os parâmetros dos elementos desenhados (`elements.ts`: `flags` da etapa, tipo da ação, textos por fórmula ou descrição). |
| `@sf/symbols` | Símbolos das classes: modelo (camadas, conectores, animação), desenho em Canvas 2D (`render.ts`), primitivas das normas (`iso1219.ts`), leitura e escrita de símbolos e formas em XML (`xml.ts`), válvula e cilindro configuráveis, régua de distância (`ruler.ts`), cotas (`dimension.ts`, geometria e valor), um arquivo por família em `families/` e o registro `standardSymbols()`; cores com nome trocadas por uma paleta ao desenhar (`definePaletteColors`, `paletteColor`). |
| `@sf/editor` | Editor de página sem interface gráfica: `PageEditor` (documento com desfazer, seleção, vista, ferramenta ativa), cena derivada do documento (`scene.ts`), posição dos componentes (`placement.ts`), acerto do mouse (`hit.ts`), vista (`viewport.ts`), ferramentas do mouse (`tools/`: selecionar e mover, ligar, mover segmento, definir conector, girar e escalar em `pose.ts`, desenhar elementos gráficos e texto em `draw.ts`, editar vértices em `vertices.ts`, vista), elementos gráficos (`graphics/graphic.ts`: forma do `<symbol>` embutido, limites, traço, acerto), linhas e derivações (`lines/`: polilinhas, roteador, planos de edição), caixas de texto (`text/`: marcação de índices, medida, desenho, textos ligados e marcadores `%` em `markers.ts`), propriedades sem interface (`properties/`: campos do componente, campos e modelos da linha em `line.ts`, parâmetros com unidade, editores de válvula e cilindro), configuração de 5.7 no componente (`editor-config.ts`), acoplamentos (`couplings/`: rótulos em uso, sugestões, principais e acerto do texto do rótulo em `labels.ts`; régua de distância encaixada no cilindro, marcas e ligações para a tradução em `ruler.ts`), GRAFCET da página (`grafcet/`: elementos e ligações em `chart.ts`, variáveis de componente e do CLP-GRAFCET em `resolve.ts`, modelos de condição do monitoramento em `templates.ts`, compilação e validação ao digitar em `index.ts`), verificação do desenho (`check/`: uma família de verificações por arquivo, GRAFCET em `grafcet.ts`, rótulos e réguas em `labels.ts`, registro e seleção dos objetos em `index.ts`), simulação na página (`simulation/`: o que o clique faz em cada classe em `actuation.ts`, a ferramenta sem edição em `tool.ts`, as cores das linhas em `colors.ts`, os valores de grandezas de 8.7 em `quantities.ts`, a seta de sentido e a esteira do fluxo em `flow.ts`), instrumentos virtuais (`instruments/`: objeto, pontas e desenho) e diagramas de estados (`diagrams/`: grandezas oferecidas, cores, disposição, escala de tempo e CSV em `diagram.ts`, desenho em `draw.ts`) inserção de classes e de objetos de biblioteca (`insert.ts`; a ferramenta que prende o símbolo ao cursor em `tools/place.ts`), quadro de desenho (`frame/`: disposição na folha em `layout.ts`, desenho em `paint.ts`), exportação (`export/`: contexto de gravação em `recorder.ts`, SVG, PDF e WMF em `svg.ts`, `pdf.ts` e `wmf.ts`, a página para exportar em `page.ts`, codificadores PNG, BMP, TIFF e GIF em `images.ts`, a imagem em faixas em `raster.ts`) e desenho da página (`paint.ts`, com os valores e as cores do quadro; `paintScene` desenha objetos soltos numa cor só, para miniaturas). Camadas de desenho (`layers.ts`, D137), filtro de seleção (`selection-filter.ts`), conexão automática (`lines/auto-connect.ts`), saltos de linha (`lines/jumps.ts`), ferramenta de cotas (`tools/dimension.ts`) e tipos de texto com fonte própria (`text/roles.ts`). |
| `apps/desktop` | Aplicativo: estado (`app/store.ts`), comandos e atalhos, faixa de opções, área de trabalho com painéis (dockview; `workspace/controller.ts` abre, organiza e dá título às janelas), janelas de documento (`documents/documents.ts`: editores, janela ativa, várias janelas por página e a vista de cada uma; a página em `PageView.tsx`; a visão geral em `OverviewPanel.tsx`), bibliotecas (`library/`: a padrão e as do usuário em `libraries.ts`, com abrir, gravar, copiar e colar; árvores, busca e lista em `tree.ts`; a janela em `LibraryPanel.tsx`, miniaturas em `SymbolThumb.tsx`, perguntas em `actions.ts`, F3 em `FindSymbolDialog.tsx`; comandos em `commands/library.ts`), barra de estado, diálogos (`dialogs/`: `DialogHost` e o diálogo de propriedades com uma aba por arquivo em `dialogs/component/`, a dos elementos GRAFCET em `GrafcetTab.tsx`; `graphic/` e `text/` para elementos gráficos e textos, com a árvore de atributos; `page/` para as propriedades da página; `line/` para as propriedades da linha; `link/` para o diálogo do rótulo, com os campos de rótulo e principal reaproveitados nas abas Rótulos de conectores (`component/LabelsTab.tsx`) e Rótulos de acionamento ou Marcas (`component/MarksTab.tsx`); `check/` para Verificar desenho, também antes de simular; abas Textos e Elementos gráficos da edição múltipla; `confirm/`), o serviço do núcleo num Web Worker (`sim/core-client.ts`, com a tabela das saídas de sinal por classe que a verificação usa) e a simulação (`sim/`: `controller.ts` abre e fecha as simulações e grava os ajustes, `session.ts` é uma simulação com os acionamentos, `sim-worker.ts` o laço de 8.4 num Web Worker próprio, `grafcet-runner.ts` o GRAFCET dentro do laço, `grafcet.ts` o modo, a compilação na partida e o estado visto pela página, `SliderPopup.tsx` a janela de ajuste, `SimulationMenu.tsx` o menu do clique direito (posições do seletor), `sounds.ts` a síntese e a reprodução dos sons e `sound-watch.ts` o que dispara cada som; controle de jogo em `gamepad/` (atribuições e mapeamento em `gamepad.ts`, leitura e aplicação em `runner.ts`, diálogo em `GamepadDialog.tsx`); comandos em `commands/simulation.ts`; estado na barra de status), os diálogos de simulação (`dialogs/quantities/` valores de grandezas, `dialogs/instrument/` instrumentos virtuais, `dialogs/diagram/` diagrama de estados e escolha das grandezas) e o osciloscópio (`scope/`: ajustes lidos e gravados nos parâmetros em `settings.ts`, varredura, disparo e desenho da tela em `screen.ts`, botão giratório em `Knob.tsx`, painel em `ScopePanel.tsx`, painéis abertos e sonda em `scopes.ts`). Falhas (11.2, 11.3): a configuração escolhida em cada página e a senha em `failures/controller.ts`, os diálogos em `dialogs/failures/` (gerenciamento, configuração com os objetos candidatos em `candidates.ts`, senha), defeitos, reparos e marcas da simulação em `sim/faults.ts`, comandos em `commands/failures.ts`; a faixa, o clique de reparo e as marcas na `PageView`. Opções do usuário (`settings/`: valores, padrões, gravação e cores em `settings.ts`; campos, faixas e unidades dos grupos herdáveis em `group-fields.ts`; unidades de exibição em `units.ts`, com o diálogo em `dialogs/units/`), arquivos (`files/`: acesso em `host.ts`, com o host do navegador e o do desktop; Novo, Abrir, Salvar, Fechar e Sair em `controller.ts`), projeto (`project/`: árvore, editores das páginas e propriedades efetivas em `controller.ts`, desfazer comum em `undo.ts`, a janela em `ProjectPanel.tsx`), os diálogos `dialogs/options/` (Opções, com a página Som em `SoundPage.tsx`, e o formulário dos grupos herdáveis, também nas propriedades da página) e `dialogs/project/` (propriedades do projeto e das pastas, Renumerar, Renomear), comandos em `commands/file.ts` e `commands/project.ts`. `gallery.html` mostra todos os símbolos (`?q=filtro&act=1&scale=6`). |
| `apps/desktop/electron` | Aplicativo de desktop (D112): `main.ts` é o processo principal (protocolo `app://bundle/` com a política de segurança, janela e o estado dela, diálogos e gravação atômica dos arquivos, pastas de símbolos (ler, gravar, Lixeira, renomear e criar subpasta, só dentro da raiz escolhida), bibliotecas lembradas em `bibliotecas.json`, pedido de fechar, uma instância só e os arquivos da linha de comando), `preload.ts` expõe a ponte `sfDesktop` (tipos em `src/desktop/api.ts`), `after-pack.cjs` limpa o pacote; o build fica em `vite.electron.config.ts` e o empacotamento no campo `build` de `apps/desktop/package.json`. |
| `tools/extract-catalog` | Gera o catálogo a partir do Anexo A. |
| `tools/build-wasm` | Compila o núcleo e copia `sf_core.wasm` para `packages/sim/wasm/`. |
| `tools/make-icon` | Desenha o ícone do aplicativo (`apps/desktop/public/icone.svg`, `apps/desktop/build/icon.ico`). |

## Onde mudar o quê

| Quero... | Mexa em |
|---|---|
| Implementar uma classe de componente | um arquivo em `core/models/src/<domínio>/`, e uma linha de registro em `core/assembly/src/classes/<domínio>.rs` |
| Mudar o formato da configuração de válvulas | `core/assembly/src/classes/valve_config.rs` |
| Mudar o balanço de forças ou o percurso do carretel das válvulas | `core/models/src/valve.rs` |
| Mudar uma lei física compartilhada (vazão ISO 6358, viscosidade) | o arquivo da lei em `core/models/src/<domínio>/` |
| Mudar uma constante física (R, T0, ρ0, volumes de nó) | `core/models/src/constants.rs` |
| Mudar a capacitância, o valor inicial ou a condutância de um tipo de nó | `core/assembly/src/env.rs` (`node_rule`) |
| Tratar conectores livres de um domínio | `Registry::register_terminator`, em `core/assembly/src/classes/<domínio>.rs` |
| Ligar um modelo a todo nó de um domínio | `Registry::register_node_model`, em `core/assembly/src/classes/<domínio>.rs` |
| Mudar a lei do caminho de uma válvula direcional de um domínio | o `PathLaw` em `core/models/src/<domínio>/directional.rs` |
| Mudar batentes ou aderência dos cilindros | `core/models/src/piston.rs` |
| Mudar tolerâncias, passo máximo ou ordem do integrador | `core/solver/src/options.rs` |
| Mudar a tolerância absoluta de um tipo de variável | `core/system/src/domain.rs` (`VarKind::atol`) |
| Mudar a resistência interna das fontes, dos contatos ou o limite de curto-circuito | `core/models/src/electric/mod.rs` |
| Mudar um modelo elétrico fora do núcleo mínimo | o arquivo da família em `core/models/src/electric/`: `generators.rs` (rede, tomada, alternador, conversores, geradores de sinal), `special.rs` (resistores especiais, transformador, pessoa, grupos de lâmpada), `diodes.rs`, `thyristors.rs`, `fets.rs`, `opamp.rs`, `relay_units.rs` (relés AC, automotivos, temporizadores, pisca, limpador), `switches.rs` (repique, várias posições, disjuntores, diferenciais, termostatos, plugue, relé de segurança), `meters.rs` (ohmímetro, wattímetros, cronômetro, sensor de batida, painel da bancada), `control.rs` (elementos de regulação), `cards.rs` (cartões, amplificadores proporcionais, softstarter), `io_ports.rs` (E/S externa) |
| Mudar uma máquina elétrica ou a estimativa pela placa | `core/models/src/electric/machines/`: `mod.rs` (eixo comum, sobrevelocidade), `estimate.rs` (valores internos pela placa), `dc.rs`, `induction.rs`, `synchronous.rs`, `bench.rs` (bancada e solenoide linear) |
| Mudar a inércia mínima dos nós rotacionais | `J_NODE_MIN` em `core/models/src/constants.rs`; a regra de nó em `core/assembly/src/env.rs` |
| Registrar uma classe elétrica (incluindo pontes entre conectores) | `core/assembly/src/classes/electric.rs` (`register_machines`, `register_control` e a macro `element!` das duas versões de cada elemento de regulação) |
| Implementar um componente digital com pinos elétricos | uma `Logic` em `core/models/src/digital/` (só a função lógica) e o registro com `Chip` em `core/assembly/src/classes/digital.rs` |
| Mudar um grupo de válvulas pneumáticas, o terminal de válvulas ou o bloco de segurança | `core/models/src/pneumatic/groups.rs` (triplas, reguladora dupla, temporizadoras de grupo, desviadora, amplificador, bimanual) e `terminal.rs` (carretel com atrasos, válvula avulsa, discos, bloco de segurança); registro, placas de fim e pontes em `core/assembly/src/classes/pneumatic.rs`; símbolos em `packages/symbols/src/families/fluid-groups.ts` |
| Mudar os atuadores pneumáticos fora do núcleo mínimo, os módulos passo a passo ou o sequenciador | `core/models/src/pneumatic/multi_cylinder.rs` (êmbolos em série e telescópico), `muscle.rs`, `rotary.rs` (semi-rotativos e motor com exaustão intermediária), `stepper.rs`, `proportional.rs` (reguladora proporcional), `logic.rs` (sensor de baixa pressão); registro em `core/assembly/src/classes/pneumatic.rs`; símbolos em `packages/symbols/src/families/fluid-actuators.ts`, `fluid-groups.ts`, `fluid-proportional.ts`, `fluid-instruments.ts`; acionamento em `packages/editor/src/simulation/actuation.ts` (D127, D128) | `core/acceptance/tests/pneumatic_actuators.rs`, `pneumatic_groups.rs` |
| Mudar o acoplamento analógico pelos rótulos (sensores, conversores, válvula proporcional) | domínio `Signal` em `core/system/src/domain.rs`; canais ocultos `X#k` unidos em `core/assembly/src/build.rs`; barramento, multiplicadores e comutação em `core/models/src/label.rs`; partes fluidas em `sensing.rs`, elétricas em `electric/analog_io.rs`, válvula em `pneumatic/proportional.rs` (D125); codificadores de deslocamento em `electric/analog_io.rs`, com o curso no canal `M#1` dos cilindros e o nó `posição:` da tradução (`packages/circuit/src/translate.ts`, D126); símbolos em `fluid-instruments.ts`, `fluid-proportional.ts` e `electric-analog.ts` |
| Mudar as válvulas hidráulicas fora do núcleo mínimo (compensadoras, cartuchos, contrabalanço, retenções especiais, divisoras) | `core/models/src/hydraulic/compensator.rs`, `pressure.rs`, `check.rs`, `flow_control.rs` (D131); registro em `core/assembly/src/classes/hydraulic.rs`; símbolos em `packages/symbols/src/families/fluid-hyd-valves.ts` | `core/acceptance/tests/hydraulic_valves.rs` |
| Mudar as válvulas hidráulicas contínuas, as solenoides 2/2 ou a hidráulica móbil (alavanca, bloco LS, joystick) | `core/models/src/hydraulic/proportional.rs`; corrente relativa do amplificador em `core/models/src/electric/cards.rs` (D132); símbolos em `packages/symbols/src/families/fluid-hyd-continuous.ts` (solenoide proporcional da válvula de pressão em `fluid-valves.ts`); controles deslizantes em `packages/editor/src/simulation/actuation.ts` | `core/acceptance/tests/hydraulic_proportional.rs` |
| Mudar os atuadores, motores e sensores hidráulicos fora do núcleo mínimo (dupla função, unidade de carga, intensificador, motor com sensor óptico, medidor de engrenagens, semi-rotativo, termômetro) | `core/models/src/hydraulic/actuators.rs`, `motor.rs`, `sensors.rs`, `core/models/src/pneumatic/rotary.rs` (D133); registro em `core/assembly/src/classes/hydraulic.rs`; símbolos em `packages/symbols/src/families/fluid-hyd-actuators.ts`, `fluid-actuators.ts` e `fluid-instruments.ts` | `core/acceptance/tests/hydraulic_actuators.rs` |
| Mudar a alimentação hidráulica fora do núcleo mínimo (bombas variáveis, proporcional, reversível, de palhetas, LS, de dois estágios, de pistão pneumática, de retorno, blocos, direção hidráulica) | `core/models/src/hydraulic/pumps.rs`, `supply.rs` (D134); registro em `core/assembly/src/classes/hydraulic.rs`; símbolos em `packages/symbols/src/families/fluid-hyd-supply.ts`; volante e seletor do bloco em `packages/editor/src/simulation/actuation.ts` | `core/acceptance/tests/hydraulic_pumps.rs` |
| Mudar as classes automotivas (chaves, atuadores, alternador, sensores, unidades de controle, freios, carro) | `core/models/src/automotive/` (`switches.rs`, `machines.rs`, `sensors.rs`, `control.rs`, `brakes.rs`, `car.rs`; D135); registro em `core/assembly/src/classes/automotive.rs`; símbolos em `packages/symbols/src/families/automotive.ts`; seletores e janela do carro em `packages/editor/src/simulation/actuation.ts` | `core/acceptance/tests/automotive.rs` |
| Mudar a mecânica rotacional, a junta rígida ou as esteiras | `core/models/src/mech.rs`, `animations.rs` (D136); registro em `core/assembly/src/classes/mech.rs` e `automotive.rs`; símbolos em `packages/symbols/src/families/mech-animations.ts` | `core/acceptance/tests/mech_animations.rs` |
| Mudar quando um nó de conector livre escapa para a atmosfera | `build` em `core/assembly/src/build.rs` (regra do nó livre, D123); `closed_when_free` no `Instance` do componente |
| Mudar limiares, atraso de troca ou faixa do sorteio dos circuitos integrados | `core/models/src/digital/mod.rs` (`Chip`, `T_SWITCH`, `T_VAR_SPAN`) |
| Mudar o ciclo do módulo lógico (pulsos de borda, marcador) | `core/models/src/timing.rs` (`CYCLE`) |
| Fixar ou sortear a semente da partida | `options.seed` da descrição; sem ela, `packages/sim/src/core.ts` sorteia uma |
| Aceitar uma diferença entre um modelo e o catálogo | `ACCEPTED` em `core/acceptance/tests/catalog.rs`, com o motivo |
| Mudar a ordem das fases de evento | `core/system/src/domain.rs` (`PHASES`) |
| Mudar o intervalo de saída padrão, o passo único ou o limite de trepidação | `core/system/src/runner.rs` (`RunOptions`) |
| Acrescentar um comando da simulação para a interface | `core/system/src/runner.rs`, `core/wasm/src/lib.rs` e `packages/sim/src/core.ts` |
| Mudar o nome ou as extensões do formato próprio | `packages/document/src/format/names.ts` |
| Acrescentar uma propriedade de página | `packages/document/src/model/properties.ts` |
| Acrescentar uma unidade | `catalog/units.json` |
| Acrescentar um comando de edição | `packages/document/src/edit/commands.ts` |
| Dar nome próprio a outra entrada mascarada | `catalog/own-ids.json`; o caminho de volta ao id do núcleo e dos símbolos é `modelClassOf` em `packages/catalog/src/index.ts` (D129), testado em `packages/symbols/test/symbols.test.ts` |
| Desenhar ou mudar o símbolo de uma classe | o arquivo da família em `packages/symbols/src/families/` (o registro fica no fim dele) |
| Mudar um símbolo elétrico fora do núcleo mínimo | `packages/symbols/src/families/`: `electric-supply.ts`, `electric-special.ts`, `electric-semiconductors.ts`, `electric-relays.ts`, `electric-switchgear.ts`, `electric-meters.ts`, `electric-machines.ts` (marca do rotor por `PIC_phi`, rotação em 1/min), `electric-control.ts` |
| Mudar o desenho das válvulas direcionais ou do cilindro | `packages/symbols/src/valve.ts`, `packages/symbols/src/cylinder.ts` |
| Mudar as opções ou a validação dos editores de válvula e cilindro | `packages/editor/src/properties/valve.ts`, `cylinder.ts` (regras) e `apps/desktop/src/dialogs/component/ValveTab.tsx`, `CylinderTab.tsx` (abas) |
| Acrescentar uma aba ao diálogo de propriedades | um arquivo em `apps/desktop/src/dialogs/component/` e a aba em `ComponentDialog.tsx`; o que grava vai em `ComponentChanges` (`packages/editor/src/properties/component.ts`) |
| Acrescentar uma terminação de conector (5.6) | `TERMINATION_CLASS` em `packages/document/src/model/terminations.ts` (classe cujo símbolo a desenha e que a simula) e o rótulo em `apps/desktop/src/dialogs/connector/ConnectorDialog.tsx` |
| Mudar o passo da rotação ou da escala pelo mouse | `ROTATE_STEP`, `SCALE_STEP` em `packages/editor/src/tools/pose.ts` |
| Acrescentar um modo do mouse (ligar conectores, desenhar) | uma ferramenta em `packages/editor/src/tools/` e o método que a ativa no `PageEditor` |
| Acrescentar uma operação de edição da página | a receita em `packages/document/src/edit/commands.ts`, o método no `PageEditor` e o comando em `apps/desktop/src/commands/` |
| Mudar cores, grade ou realce do desenho da página | `packages/editor/src/paint.ts` |
| Mudar o traçado automático das linhas (candidatos, custos) | `packages/editor/src/lines/route.ts` |
| Mudar o que acontece com linhas e derivações ao mover, ligar, cortar, excluir | `packages/editor/src/lines/plan.ts` (um plano por operação, aplicado numa só edição) |
| Acrescentar uma forma ou um tipo de animação de camada | `packages/symbols/src/types.ts` e `packages/symbols/src/render.ts` (e `xml.ts`, se a forma puder ser um elemento gráfico) |
| Acrescentar um elemento gráfico ou mudar como se desenha | `shapeFrom` em `packages/editor/src/tools/draw.ts`, `packages/editor/src/graphics/graphic.ts` e o comando em `apps/desktop/src/commands/draw.ts` |
| Mudar as cores, espessuras, estilos ou pontas oferecidos | `apps/desktop/src/dialogs/graphic/stroke-options.ts` |
| Mudar os modelos físicos oferecidos às linhas, ou o que vai para o objeto `<line>` | `LINE_MODELS` e `writeLineChanges` em `packages/editor/src/properties/line.ts`; criação e limpeza do objeto em `ensureLineObject`, `setLineModel`, `pruneLineObjects` (`packages/document/src/edit/commands.ts`) |
| Mudar como a linha é desenhada (cor, traço, pontas) | `drawLine` em `packages/editor/src/paint.ts`; atributos em `LineLook` (`packages/document/src/model/types.ts`) |
| Mudar o diálogo da linha | `apps/desktop/src/dialogs/line/LineDialog.tsx` (aberto por duplo clique numa linha e por Propriedades com uma linha selecionada) |
| Acrescentar um marcador predefinido (`%...`) | `MARKERS` e `markerValues` em `packages/editor/src/text/markers.ts` |
| Mudar as referências cruzadas, interrupções e o texto do alvo (6.4) | `packages/editor/src/cad/references.ts`; o cálculo do projeto inteiro e o mapa dos alvos em `apps/desktop/src/app/references.ts` (`ReferenceSync`) |
| Mudar bornes, réguas, pontes e a fiação (6.6) | `packages/editor/src/cad/terminals.ts` (borne na linha), `strips.ts` (réguas e verificações 14, 15, 17), `wiring.ts` (alvos e pontes), `project.ts` (réguas, cabos e traduções na raiz do projeto) |
| Mudar cabos e fios (6.6) | `packages/editor/src/cad/cables.ts`; aba Fios em `apps/desktop/src/dialogs/cad/WiresTab.tsx` |
| Mudar a imagem de contatos, a ligação mecânica ou a decoração dos contatos | `packages/editor/src/cad/contacts.ts`, `mechanical.ts`, `decoration.ts`; o desenho em `packages/editor/src/paint.ts` |
| Acrescentar uma verificação do CAD (12, 18 a 21) | `packages/editor/src/check/loops.ts`, registrada em `check/index.ts` |
| Criar outro bloco (grupo com modelo e filhos refeitos) | `PageEditor.setBlock` com uma chave reservada `@...`; exemplos em `packages/editor/src/cad/table.ts`, `report.ts`, `function-diagram.ts`, `dxf.ts`; abrir o editor pelo grupo em `openProperties` (`apps/desktop/src/dialogs/dialogs.ts`) |
| Acrescentar um modelo padrão de relatório ou uma propriedade de objeto | `REPORT_TEMPLATES` e `reportObjects` em `packages/editor/src/cad/report.ts` |
| Ler outra entidade do DXF | `emit` em `packages/editor/src/cad/dxf.ts` |
| Acrescentar um perfil de fábrica ou uma categoria de perfil | `builtInProfiles` e `PROFILE_CATEGORIES` em `apps/desktop/src/profile/profile.ts`; consultas de visibilidade em `profile/controller.ts` |
| Esconder outro elemento no modo de configuração | uma consulta em `ProfileController` (`apps/desktop/src/profile/controller.ts`) e o botão ou caixa no diálogo (`dialogs/profile/CustomizePanel.tsx`) |
| Mudar a faixa de opções de fábrica | `RIBBON` e `QUICK_ACCESS` em `apps/desktop/src/ribbon/layout.ts`; a do perfil vem de `App.ribbonLayout()` |
| Escrever um tópico da ajuda ou ligar um diálogo ao F1 | `TOPICS` e `DIALOG_TOPICS` em `apps/desktop/src/help/topics.ts` |
| Lembrar mais um estado das janelas laterais | `SidePlace` e `#remember` em `apps/desktop/src/workspace/controller.ts` |
| Acrescentar um tipo de modelo | `TEMPLATE_KINDS` em `apps/desktop/src/templates/templates.ts` e `applyTemplate`/`captureTemplate` em `templates/actions.ts` |
| Mudar o arquivo de símbolo avulso | `packages/editor/src/graphics/symbol-file.ts` |
| Mudar o protocolo do módulo de E/S | `apps/desktop/src/io/protocol.ts` (codificação), `io/serial.ts` (transporte), `io/controller.ts` (`watchIo`, a ponte com a simulação); descrição em `docs/protocolo-es.md` |
| Mudar o mouse 3D | `readMotion` e `navigation` em `apps/desktop/src/io/mouse3d.ts` |
| Mudar o servidor ou o cliente OPC UA | `apps/desktop/electron/opcua.ts` (node-opcua, processo principal), `electron/opcua-ipc.ts` (mensagens), `apps/desktop/src/opc/` (variáveis, ligações `@opc`, `watchOpc`); descrição em `docs/opc-ua.md` |
| Mudar quais variáveis o servidor OPC UA publica ou os identificadores | `serverVariables` em `apps/desktop/src/opc/variables.ts`; testes em `apps/desktop/test/opc-bridge.test.ts` e `opcua.test.ts` |
| Testar o laço real da simulação (worker e núcleo) sem navegador | `useInProcessWorker()` de `apps/desktop/test/in-process-worker.ts`; exemplos em `sim-loop.test.ts` e `performance.test.ts` |
| Mudar o tema claro/escuro ou as cores do desenho no escuro | `apps/desktop/src/app/theme.ts` (`app.theme`, `themedContext`, `darkCss`); a escolha fica em `appearance.theme`; testes em `apps/desktop/test/theme.test.ts` |
| Conferir o desempenho (21.16) | `apps/desktop/test/performance.test.ts`; os números aparecem com `npx vitest run apps/desktop/test/performance.test.ts --silent=false` |
| Acrescentar uma tecnologia ativa ou opção de partida | `ACTIVE_TECHS`, `launchFromArgs` e `launchFromQuery` em `apps/desktop/src/app/edition.ts`; as flags aceitas no `sf:launch-args` de `apps/desktop/electron/main.ts` |
| Escrever a descrição de uma família de componentes | `FAMILIES` em `apps/desktop/src/didactic/descriptions.ts` |
| Acrescentar um circuito de exercício do programa | `BUILTIN_EXERCISES` em `apps/desktop/src/didactic/exercises.ts` (posições e ligações `parte.conector`); o teste em `apps/desktop/test/didactic.test.ts` confere as ligações |
| Acrescentar um tipo de item de apresentação | `PresentationItem` e `readItem` em `apps/desktop/src/didactic/presentation.ts`; mostrar em `showItem` (`PresentationDialog.tsx`) |
| Mudar a sintaxe das referências dos textos ligados | `resolveReference` em `packages/editor/src/text/textbox.ts` e a árvore em `apps/desktop/src/dialogs/text/AttributeTree.tsx` |
| Mudar onde ficam descrição, número ou atributos da página e do projeto | `packages/document/src/model/attributes.ts` |
| Gravar várias edições como uma só (um diálogo com várias abas) | `PageEditor.batch` (usa `EditHistory.group`) |
| Acrescentar ou mudar uma verificação do desenho (5.14) | uma função `Check` no arquivo da família em `packages/editor/src/check/`, registrada em `RUNS` (`check/index.ts`); número, rótulo e se é física em `CHECKS` (`check/types.ts`) |
| Mudar como a página vira a descrição do núcleo (terminações, linhas com modelo, potenciais, prefixos) | `packages/circuit/src/translate.ts`; parâmetros e faixas em `packages/circuit/src/params.ts` |
| Mudar o ritmo do laço da simulação (bloco, orçamento por volta, atraso máximo, média do tempo real) ou um modo (Avançar, Retroceder) | `apps/desktop/src/sim/sim-worker.ts`; mensagens em `sim-protocol.ts` |
| Mudar o que um clique faz em simulação (pulsante, trava, seletor, deslizantes) | `actuationOf` em `packages/editor/src/simulation/actuation.ts`; Shift, Ctrl e o botão do mouse em `SimulationSession.press` (`apps/desktop/src/sim/session.ts`) |
| Mudar limiares ou cores dos estados das linhas (8.7) | `THRESHOLDS` e `lineState` em `packages/circuit/src/view.ts`; cores padrão em `LINE_COLORS` (`packages/editor/src/simulation/colors.ts`), as das opções e a cor pelo potencial em `lineColorTable` e `potentialColor` (`apps/desktop/src/settings/settings.ts`) |
| Mudar o que volta ao documento ao parar (8.6) | `writeBack` em `apps/desktop/src/sim/controller.ts` |
| Mudar os valores de grandezas na página (8.7): grandezas, onde aparecem, arredondamento | `packages/editor/src/simulation/quantities.ts`; diálogo em `apps/desktop/src/dialogs/quantities/QuantitiesDialog.tsx` |
| Mudar os instrumentos virtuais (9.2): grandezas, sinal, desenho | `packages/editor/src/instruments/`; diálogo em `apps/desktop/src/dialogs/instrument/` |
| Mudar o diagrama de estados (9.3): grandezas oferecidas, cores, colunas, escala, CSV | `packages/editor/src/diagrams/diagram.ts` e `draw.ts`; diálogos em `apps/desktop/src/dialogs/diagram/`; o registro em `packages/sim/src/log.ts` |
| Mudar o painel do osciloscópio (9.4): passos dos botões, disparo, modos, cores | `apps/desktop/src/scope/` (`settings.ts`, `screen.ts`, `ScopePanel.tsx`); pontos por tela em `POINTS_PER_SCREEN` (`scopes.ts`) |
| Mudar a sonda rápida (capacidade, passo mínimo) | `PROBE_CAPACITY` e `MIN_PROBE_INTERVAL` em `core/system/src/runner.rs`; o buffer da interface em `packages/sim/src/probe.ts` |
| Mudar a física das linhas pneumáticas longas ou dos tubos hidráulicos | `core/models/src/pneumatic/line.rs`, `core/models/src/hydraulic/pipe.rs`; a escolha pelo `model-type` em `core/assembly/src/classes/pneumatic.rs` e `hydraulic.rs` |
| Mudar os rótulos de ligação: tipos, sugestões, principais, o texto na página | `packages/editor/src/couplings/labels.ts`; vínculo ao principal em `packages/document/src/edit/links.ts`; diálogo em `apps/desktop/src/dialogs/link/`; verificação em `packages/editor/src/check/labels.ts` |
| Mudar a física de uma falha (11.1) | o modelo da classe em `core/models/src/` (o caso vem de `fault::case`); utilidades comuns em `core/models/src/fault.rs` |
| Mudar a classe ou o valor quase ideal da linha ideal com falha | `FAULT_LINE_CLASS` em `packages/circuit/src/translate.ts`; `IDEAL_LINE_QNN` (`core/assembly/src/classes/pneumatic.rs`), `IDEAL_PIPE_RT` (`hydraulic.rs`), `Wire` (`core/models/src/electric/passive.rs`) |
| Mudar padrões e atributos das configurações de falha (19.3) | `packages/document/src/model/failures.ts`; leitura e gravação em `format/page-read.ts` e `format/page-write.ts` |
| Mudar o reparo na simulação (tentativa, marcas, faixa, registro) | `FaultTracker`, `repairTarget`, `repairSummary` e `repairLog` em `apps/desktop/src/sim/faults.ts`; faixa, lista de falhas e marcas em `apps/desktop/src/documents/PageView.tsx` |
| Mudar a seta de sentido ou a esteira do fluxo (vazões de referência, velocidade, traço) | `packages/editor/src/simulation/flow.ts`; a vazão de cada linha em `FrameView.lineFlow` (`packages/circuit/src/view.ts`); o desenho em `packages/editor/src/paint.ts`; a fase por página em `SimulationSession.belt` |
| Mudar as setas de referência dos instrumentos | `drawReferenceArrow` em `packages/editor/src/instruments/draw.ts` |
| Mudar um som (categoria, síntese, limites) ou quando ele toca | `apps/desktop/src/sim/sounds.ts`; os gatilhos em `sim/sound-watch.ts`; a página Som em `dialogs/options/SoundPage.tsx` |
| Mudar o controle de jogo (variáveis oferecidas, zona morta, botões) | `apps/desktop/src/gamepad/gamepad.ts` e `runner.ts`; diálogo em `GamepadDialog.tsx` |
| Mudar o que o circuito protegido permite | `PageEditor.locked`, `apply`, `applyFailures` e os instrumentos em `packages/editor/src/editor.ts`; o mouse em `SelectTool` (`tools/select.ts`); os comandos em `App.isEnabled` |
| Mudar a sintaxe das expressões do GRAFCET (operadores, funções, tempos, unidades) | `packages/grafcet/src/lexer.ts` e `parser.ts` |
| Mudar a evolução do GRAFCET (ordem das regras, ações, forçamento, monitoramento) | `packages/grafcet/src/engine.ts`; o que é erro ou aviso em `compile.ts` |
| Mudar como o desenho vira GRAFCET (ligações, parciais, alvo, numeração das etapas) | `packages/editor/src/grafcet/chart.ts` |
| Mudar as variáveis de componente ou do CLP-GRAFCET nas expressões | `packages/editor/src/grafcet/resolve.ts` |
| Mudar quando o GRAFCET é avaliado na simulação ou como escreve no circuito | `apps/desktop/src/sim/grafcet-runner.ts`; pausa e avisos em `sim-worker.ts` |
| Mudar modos, cores da moldura, padrões herdados ou o bipe do GRAFCET | `apps/desktop/src/sim/grafcet.ts` |
| Mudar o símbolo de etapa, transição, ação, moldura ou CLP-GRAFCET | `packages/symbols/src/families/grafcet.ts` |
| Mudar a física do CLP-GRAFCET (limiares, tensão das saídas, consumo) | `core/models/src/logic/plc.rs` |
| Acrescentar ou mudar um modelo de condição do monitoramento | `CONDITION_TEMPLATES` em `packages/editor/src/grafcet/templates.ts`; o bloco do diálogo em `apps/desktop/src/dialogs/component/ConditionTemplates.tsx` |
| Acrescentar ou mudar uma opção do usuário (4.8) | tipo, padrão e Redefinir em `apps/desktop/src/settings/settings.ts`; a página em `apps/desktop/src/dialogs/options/OptionsDialog.tsx` |
| Mudar campos, faixas ou unidades de Simulação, GRAFCET, Ambiente e Fluido | `GROUP_FIELDS` em `apps/desktop/src/settings/group-fields.ts`; os óleos prontos em `FLUIDS` (`settings.ts`); os nomes e padrões de 19.2 em `packages/document/src/model/properties.ts` |
| Mudar a herança das propriedades (6.1) | `groupInherits`, `resolveProperties` e `applyGroupChanges` em `packages/document/src/model/properties.ts`; os níveis em `ProjectController` (`apps/desktop/src/project/controller.ts`) |
| Mudar a árvore do projeto (mover, Ctrl+setas, renumerar, nomes dos arquivos) | `packages/document/src/model/project.ts`; a janela em `apps/desktop/src/project/ProjectPanel.tsx` |
| Mudar Novo, Abrir, Salvar, Fechar ou a pergunta de salvar | `apps/desktop/src/files/controller.ts`; acesso a arquivos em `files/host.ts` |
| Mudar diálogos de arquivo, gravação no disco, janela ou segurança do aplicativo de desktop | `apps/desktop/electron/main.ts`; o que a interface pode pedir em `electron/preload.ts` e `src/desktop/api.ts` |
| Mudar instalador, associações de arquivos ou fusíveis | campo `build` de `apps/desktop/package.json` |
| Mudar as unidades de exibição oferecidas ou os conjuntos prontos (4.9) | `UNIT_ROWS` e `UNIT_SYSTEMS` em `apps/desktop/src/settings/units.ts`; as unidades de cada grandeza em `catalog/units.json` (`display`) |
| Mudar a biblioteca: abrir, gravar, copiar e colar, pastas do disco, bibliotecas lembradas | `apps/desktop/src/library/libraries.ts`; a janela em `LibraryPanel.tsx`; acesso às pastas em `files/host.ts` e `electron/main.ts` (`sf:read-folder`, `sf:folder-op`) |
| Mudar a busca da biblioteca e do F3 (aproximada, árvore filtrada, lista) | `filterTree` e `allItems` em `apps/desktop/src/library/tree.ts`; o diálogo em `library/FindSymbolDialog.tsx` |
| Mudar como um símbolo ou subcircuito entra na página | `insertSource` e `previewInsert` em `packages/editor/src/editor.ts`; a ferramenta em `tools/place.ts` |
| Mudar as janelas de documento: nova janela, vista de cada janela, fechar todas, organizar, lista, visão geral | `apps/desktop/src/documents/documents.ts` (vistas), `workspace/controller.ts` (organizar, títulos, lista), `files/controller.ts` (fechar), `documents/OverviewPanel.tsx`; comandos em `commands/view.ts` |
| Mudar o quadro de desenho: modelo, herança, arquivo, tamanho da folha, módulo ou divisões | `packages/document/src/model/frame.ts` (carimbo como planilha em `title-block.ts`); desenho em `packages/editor/src/frame/` (`layout.ts`, `paint.ts`); herança no projeto em `apps/desktop/src/project/controller.ts` (`setFolderFrame`, `inheritedFrame`); abas e editor de quadros em `apps/desktop/src/dialogs/frame/`; arquivo em `files/controller.ts` (`chooseFrame`, `saveFrame`) |
| Mudar réguas, faixas de divisões ou o ajuste delas com o mouse | `apps/desktop/src/documents/EdgeBars.tsx`; comandos em `commands/zoom.ts` |
| Mudar um formato de exportação | `packages/editor/src/export/` (`svg.ts`, `pdf.ts`, `wmf.ts`, `images.ts`; o que o Canvas faz em `recorder.ts`); escolhas e bytes em `apps/desktop/src/export/` (`ExportDialog.tsx`, `output.ts`) |
| Mudar a impressão: folhas, escala, margens, cópias ou impressoras | `apps/desktop/src/print/` (`sheets.ts` divide em folhas, `print.ts` monta e imprime, `PrintDialog.tsx`); impressoras em `apps/desktop/electron/main.ts` (`sf:printers`, `sf:print`) |
| Mudar o desfazer comum do projeto | `apps/desktop/src/project/undo.ts` |
| Mudar quais páginas simulam juntas, de onde vêm as opções da simulação ou as páginas relacionadas do CLP | `begin`, `#build` e `relatedPlcs` em `apps/desktop/src/sim/controller.ts` |
| Acrescentar cores com nome nos símbolos (como as do GRAFCET) | `definePaletteColors` no arquivo da família (`packages/symbols/src/families/grafcet.ts`); a paleta das opções em `grafcetPalette` (`apps/desktop/src/settings/settings.ts`) |
| Mudar a régua de distância: encaixe, marcas, desenho | `packages/editor/src/couplings/ruler.ts` (encaixe e marcas), `packages/symbols/src/ruler.ts` (símbolo); abas em `apps/desktop/src/dialogs/component/MarksTab.tsx` |

## Comandos

```
npm test              # testes TypeScript (Vitest)
npm run test:rust     # testes do núcleo (cargo test --workspace)
npm run typecheck     # tsc
npm run build:wasm    # compila o núcleo para WebAssembly
npm run catalog       # regenera catalog/classes.json a partir do Anexo A
npm run check         # typecheck + testes TS + testes Rust
npm run dev           # interface no navegador (Vite, porta 5173)
npm run build:desktop # interface e processo principal em apps/desktop/dist e dist-electron
npm run dist:desktop  # instalador do Windows em apps/desktop/release
npm run icon          # redesenha o ícone
npm run electron -w @sf/desktop      # abre o aplicativo já compilado
npm run electron:dev -w @sf/desktop  # aplicativo sobre o servidor do Vite (F12: ferramentas)
```
