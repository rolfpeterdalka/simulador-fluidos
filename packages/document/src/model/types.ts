/**
 * Modelo de documento: projeto -> páginas -> objetos (2.2 e 19).
 *
 * Regras gerais:
 * - Campos opcionais ausentes = atributo ausente no arquivo (a gravação não
 *   inventa atributos que não estavam lá).
 * - Tudo o que o leitor não conhece fica em `extra` (atributos) ou em listas
 *   de XmlElement, e volta igual na gravação (19.7, regra 2).
 * - Valores de parâmetros ficam como texto, como no arquivo; a conversão para
 *   número e para SI acontece no uso (catálogo + @sf/units).
 * - Coordenadas em unidades de 0,25 mm, origem no canto superior esquerdo,
 *   y para baixo (19.2).
 */
import type { XmlAttrs, XmlElement } from '../xml/tree.ts';

/** Atributos desconhecidos de um elemento, na ordem original. */
export type ExtraAttrs = XmlAttrs;

export interface Point {
  x: number;
  y: number;
}

/** `<parameter ident value/>` e `<state ident value/>`. */
export interface ParamValue {
  ident: string;
  value: string;
  extra?: ExtraAttrs;
}

/** `<const ident value unit/>`: valor real com unidade (gravado na unidade do modelo). */
export interface ConstValue {
  ident: string;
  value: string;
  unit: string;
  extra?: ExtraAttrs;
}

/** `<output ident unit/>`: unidade escolhida para exibir uma saída. */
export interface OutputUnit {
  ident: string;
  unit: string;
  extra?: ExtraAttrs;
}

/** Terminação de um conector livre (5.6): silenciador (pneumática) ou bujão. */
export type ConnectorTermination = 'silencer' | 'plug';

/**
 * `<connector ident con-ref/>`: conector do modelo -> conector do símbolo.
 * Propriedades do diálogo do conector (5.6) em atributos próprios (D96):
 * `designation`, `show-designation`, `termination`, `termination-angle`;
 * grandezas exibidas no modo individual (8.7) em `show-values`, separadas
 * por espaço (formato próprio, D104); rótulo de ligação dos conectores
 * lógicos (3.5, 10.1) em `label`, com o deslocamento do texto em
 * `label-dx` e `label-dy` e a moldura em `label-frame`; vínculo do elemento
 * secundário ao principal (5.12) em `label-link` (formato próprio, D106).
 */
export interface ConnectorBinding {
  ident: string;
  conRef: string;
  /** Identificação dada pelo usuário. */
  designation?: string;
  /** Exibir a identificação junto ao conector. */
  showDesignation?: boolean;
  termination?: ConnectorTermination;
  /** Sentido da terminação em graus (0 = para a direita, horário); ausente = para fora do conector. */
  terminationAngle?: number;
  /** Grandezas exibidas junto ao conector no modo individual (8.7): "pressure", "flow"... */
  showValues?: string[];
  /** Rótulo de ligação (3.5): conectores lógicos de mesmo rótulo se ligam sem linha. */
  label?: string;
  /** Deslocamento do texto do rótulo a partir da posição automática, em unidades (10.6). */
  labelDx?: number;
  labelDy?: number;
  /** Moldura no texto do rótulo; ausente = a opção da exibição. */
  labelFrame?: boolean;
  /**
   * Vínculo ao elemento principal (5.12): "ident.conector" do principal; o
   * rótulo e a identificação deste componente seguem os dele.
   */
  labelLink?: string;
  extra?: ExtraAttrs;
}

/** `<attribute user-ident name value/>` dentro de `<user-data>`. */
export interface UserAttribute {
  userIdent?: string;
  name: string;
  value: string;
  extra?: ExtraAttrs;
}

/** `<dki-data>`: identificação e descrição (3.6, 19.3). */
export interface DocumentationData {
  designation?: {
    value: string;
    displayRef?: string;
    auto?: boolean;
    extra?: ExtraAttrs;
  };
  description?: string;
  descriptionExtra?: ExtraAttrs;
  extraAttrs?: ExtraAttrs;
  /** Filhos desconhecidos de `<dki-data>`. */
  extraChildren?: XmlElement[];
}

/** Atributos e filhos desconhecidos de um elemento conhecido. */
export interface ElementExtra {
  attrs: ExtraAttrs;
  children: XmlElement[];
}

/** Dados de modelo comuns a componentes e linhas com modelo físico. */
export interface ModelData {
  parameters: ParamValue[];
  consts: ConstValue[];
  outputs: OutputUnit[];
  connectors: ConnectorBinding[];
  states: ParamValue[];
  userData: UserAttribute[];
  /** Atributos e filhos desconhecidos de `<user-data>`. */
  userDataExtra?: ElementExtra;
  dki?: DocumentationData;
  /** `<classification-data><type value/></classification-data>`, quando tem só isso. */
  classificationType?: string;
  /** Filhos desconhecidos do elemento, na ordem original. */
  extraChildren: XmlElement[];
}

export interface Bounds {
  x1: number;
  y1: number;
  width: number;
  height: number;
}

export interface Placement {
  layerRef?: string;
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
  zLocation?: number;
  style?: string;
}

export interface ComponentObject extends Bounds, Placement, ModelData {
  kind: 'component';
  /** "O" + número, único no arquivo. */
  ident: string;
  /** Classe do Anexo A; ausente em símbolos só gráficos. */
  objectRef?: string;
  symbolRef?: string;
  partsList?: boolean;
  fs4Name?: string;
  logoBoxRef?: string;
  /**
   * Elemento gráfico (5.11): componente sem classe com o símbolo embutido,
   * um `<symbol>` filho no vocabulário de 19.4 (Modelo proposto, D98).
   */
  graphic?: XmlElement;
  extra: ExtraAttrs;
}

/**
 * Referência cruzada (6.4, D143): grupo com o rótulo e o texto do alvo.
 * Elemento próprio `<cross-reference label target/>` dentro do grupo.
 */
export interface CrossReference {
  label: string;
  /** Alvo unidirecional: "fileId:ident" da página e do objeto; sem ele, o par é a outra referência de mesmo rótulo. */
  target?: string;
}

export interface GroupObject extends Bounds, Placement {
  kind: 'group';
  ident: string;
  crossRef?: CrossReference;
  /**
   * Objeto macro (5.9): conta como um componente só nas listas de peças, com
   * identificação, descrição, dados de catálogo e atributos próprios (D97).
   * Atributo `macro="true"`; a documentação vai nos mesmos elementos dos
   * componentes, antes dos objetos de dentro.
   */
  macro?: boolean;
  partsList?: boolean;
  dki?: DocumentationData;
  classificationType?: string;
  userData?: UserAttribute[];
  userDataExtra?: ElementExtra;
  children: CircuitObject[];
  extra: ExtraAttrs;
}

export interface TextBoxObject extends Bounds, Placement {
  kind: 'text-box';
  ident: string;
  value?: string;
  isLink?: boolean;
  linkRefs?: string;
  multiLinkRefs?: string;
  visible?: boolean;
  /** Conteúdo (texto e elementos filhos) preservado como está. */
  content: XmlElement['children'];
  extra: ExtraAttrs;
}

/** `<line ident object-ref>`: modelo físico de uma ligação não ideal. */
export interface LineObject extends ModelData {
  kind: 'line';
  ident: string;
  objectRef?: string;
  extra: ExtraAttrs;
}

/** `<connect>`: ligação entre dois conectores ("O15.A") ou derivações ("J3.1"). */
/**
 * Aparência de uma ligação (5.5): atributos próprios do `<connect>`, com os
 * nomes dos elementos gráficos dos símbolos (19.4). Modelo proposto (D100).
 */
export interface LineLook {
  /** #AARRGGBB; ausente: a cor do domínio. */
  color?: string;
  /** Unidades de 0,25 mm; ausente: 1. */
  width?: number;
  dash?: 'dash' | 'dot' | 'dashdot';
  /** Pontas como nos símbolos: arrow1 (seta cheia), arrow2 (aberta), ortho1 (traço). */
  startCap?: string;
  endCap?: string;
  /** Ligação reta: um segmento em qualquer ângulo, sem roteador (5.2). */
  straight?: boolean;
}

export interface ConnectObject {
  kind: 'connect';
  ident?: string;
  con1: string;
  con2: string;
  lineRef?: string;
  /** Vértices relativos à extremidade con1; o primeiro é (0, 0). */
  points: Point[];
  tubeList?: boolean;
  look?: LineLook;
  /** Camada da linha (5.5): atributo `layer-ref` do formato próprio (D100). */
  layerRef?: string;
  /** Ponte entre bornes (6.6): atributos `bridge` e `bridge-level` do formato próprio (D143). */
  bridge?: TerminalBridge;
  extra: ExtraAttrs;
  extraChildren?: XmlElement[];
}

/** Ponte entre bornes (6.6): ponte, ponte de encaixe (com nível) ou ponte de fio. */
export interface TerminalBridge {
  kind: 'bridge' | 'plug' | 'wire';
  level?: number;
}

/** Derivação em T do formato próprio (Modelo proposto de 19.3). */
export interface JunctionObject {
  kind: 'junction';
  ident: string;
  x1: number;
  y1: number;
  domain?: string;
  extra: ExtraAttrs;
  extraChildren?: XmlElement[];
}

/** Grandeza de um instrumento virtual (9.2). */
export type InstrumentQuantity = 'voltage' | 'current' | 'pressure' | 'pressureDifference' | 'flow';

/**
 * Instrumento virtual (9.2), formato próprio (D104):
 * `<virtual-instrument ident x1 y1 quantity red black description
 * show-description show-symbol show-unit layer-ref/>`. Não tem modelo: lê
 * os valores da simulação. Mostrador com o canto em (x1, y1); pontas
 * `red` e `black` como extremidades "objeto.conector" (as de ligação,
 * 19.3, com o "#n" das ocorrências repetidas, D89), ausentes enquanto não
 * colocadas. Grandezas de uma ponta (corrente, vazão, pressão) usam a que
 * houver; positivo com ela na vermelha.
 */
export interface InstrumentObject {
  kind: 'instrument';
  ident: string;
  x1: number;
  y1: number;
  /** Ausente: universal, ainda sem grandeza (a primeira ponta escolhe). */
  quantity?: InstrumentQuantity;
  red?: string;
  black?: string;
  description?: string;
  showDescription?: boolean;
  /** Símbolo da grandeza (U, I, p...); ausente = mostrar. */
  showSymbol?: boolean;
  /** Ausente = mostrar. */
  showUnit?: boolean;
  layerRef?: string;
  extra: ExtraAttrs;
  extraChildren?: XmlElement[];
}

/** Estilo do traço de uma curva do diagrama de estados. */
export type TraceStyle = 'solid' | 'dash' | 'dot';

/** `<trace object output color style width hidden/>`: uma grandeza de um componente no diagrama. */
export interface DiagramTrace {
  /** Ident do componente na página. */
  object: string;
  /** Saída da classe (Anexo A) ou do modelo. */
  output: string;
  /** "#rrggbb". */
  color?: string;
  style?: TraceStyle;
  /** Espessura em unidades (0,25 mm). */
  width?: number;
  /** Desmarcada na lista: registrada, mas não desenhada. */
  hidden?: boolean;
  extra?: ExtraAttrs;
}

/**
 * Diagrama de estados (9.3), formato próprio (D104):
 * `<state-diagram ident x1 y1 width height start end auto-fit auto-scroll
 * window columns log-file log-step color fill layer-ref>` com um
 * `<trace>` por grandeza. Intervalo em segundos; `columns` lista as
 * colunas à esquerda ("description designation quantity").
 */
export interface DiagramObject extends Bounds {
  kind: 'diagram';
  ident: string;
  /** Início e fim do intervalo exibido (s), sem ajuste automático. */
  start?: number;
  end?: number;
  /** Ajuste automático: toda a duração; ausente = ligado. */
  autoFit?: boolean;
  /** Rolagem automática com a janela dos últimos `window` segundos. */
  autoScroll?: boolean;
  window?: number;
  columns?: string;
  /** Arquivo de registro (9.3) e o incremento de tempo dele (s). */
  logFile?: string;
  logStep?: number;
  /** Cor das linhas e do texto, e do preenchimento ("#rrggbb"). */
  color?: string;
  fill?: string;
  layerRef?: string;
  traces: DiagramTrace[];
  extra: ExtraAttrs;
  extraChildren?: XmlElement[];
}

/** Elemento de `circuit-objects` que o leitor não conhece. */
export interface RawObject {
  kind: 'raw';
  element: XmlElement;
}

export type CircuitObject =
  | ComponentObject
  | GroupObject
  | TextBoxObject
  | LineObject
  | ConnectObject
  | JunctionObject
  | InstrumentObject
  | DiagramObject
  | RawObject;

/**
 * Camada de desenho (5.10, 19.2): número em `ident` (0 a 255), descrição e
 * "editar"; no formato próprio também cor (#AARRGGBB), estilo, espessura e
 * "exibir". Numa página ou num nó do projeto, só as camadas que mudam o que
 * vem de cima (D137).
 */
export interface DrawingLayer {
  ident: string;
  name?: string;
  editable?: boolean;
  /** Exibir: desligada, os objetos ficam invisíveis e não editáveis. */
  visible?: boolean;
  color?: string;
  dash?: 'dash' | 'dot' | 'dashdot';
  /** Unidades de 0,25 mm. */
  width?: number;
  extra: ExtraAttrs;
  extraChildren?: XmlElement[];
}

/** Opções da seção `failure-models` (11.2, formato próprio). */
export interface FailureSettings {
  /** Proibir alteração do circuito (vale ao reabrir). */
  locked?: boolean;
  /** Permitir simulação sem falhas (entrada "-" na lista). */
  allowIntact?: boolean;
  /** Título da configuração escolhida ao abrir. */
  defaultConfiguration?: string;
  /** Resumo SHA-256 da senha do gerenciamento, em hexadecimal. */
  passwordHash?: string;
  /** Mostrar a lista das configurações na faixa de diagnóstico. */
  showList?: boolean;
}

export interface ComponentFailure {
  ident: string;
  failureCase: number;
  consts: ConstValue[];
  extra: ExtraAttrs;
  extraChildren: XmlElement[];
}

/** Configuração de falha (11.2, 19.3). */
export interface FailureConfiguration {
  /** Nome único, mostrado na lista de configurações. */
  title: string;
  /** Texto da faixa no topo durante a simulação (formato próprio). */
  description?: string;
  /** Comentário, só no diálogo (formato próprio). */
  comment?: string;
  /** Cor da faixa com tudo reparado ("#AARRGGBB"). */
  intactColor?: string;
  /** Cor da faixa com algum defeito. */
  defectColor?: string;
  /** `specific-failure`, `replace-component` ou `none` (failures.ts). */
  repairMode?: string;
  /** Segundos da marca de resultado do reparo: −1 permanente, 0 nunca (failures.ts). */
  displayFalseDiagDuration?: number;
  /** Sem animação das linhas na simulação; ausente, ligado (formato próprio). */
  suppressLineAnimation?: boolean;
  /** Listar também os objetos sem identificação no diálogo (formato próprio). */
  listUnnamed?: boolean;
  components: ComponentFailure[];
  extra: ExtraAttrs;
  extraChildren: XmlElement[];
}

/**
 * Seção `properties` da página. Os grupos (drawing-size,
 * simulation-properties, physical-env-properties...) ficam como XML e são
 * lidos e alterados pelos acessores de model/properties.ts, o que aceita
 * tanto atributos quanto filhos `<parameter>`.
 */
export interface PageProperties {
  attrs: XmlAttrs;
  groups: XmlElement[];
}

export type SourceFormat = 'own' | 'reference';

export interface CircuitPage {
  /** 24 dígitos hexadecimais, sorteado na criação e mantido (19.2). */
  fileId: string;
  creator?: string;
  version?: string;
  rootExtra: ExtraAttrs;
  properties: PageProperties;
  /** Elementos `<symbol>` da seção symbol-graphics (interpretados pelo pacote de símbolos). */
  symbols: XmlElement[];
  failureConfigurations: FailureConfiguration[];
  /** Opções do gerenciamento das falhas (11.2): atributos da seção `failure-models`. */
  failureSettings?: FailureSettings;
  layers: DrawingLayer[];
  objects: CircuitObject[];
  /** Seção preview-images, guardada como está. */
  previewImages?: XmlElement;
  /** Atributos e filhos desconhecidos de cada seção conhecida, por tipo de seção. */
  sectionExtra: Record<string, ElementExtra>;
  /** Seções desconhecidas, na ordem original. */
  extraSections: XmlElement[];
  /** Formato de origem; páginas da referência recebem correções de leitura (19.2). */
  origin: SourceFormat;
}

/** Pasta de projeto ou de biblioteca: `<section type="circuits" name>`. */
export interface TreeFolder {
  kind: 'folder';
  name: string;
  extra: ExtraAttrs;
  /** Propriedades herdáveis e outros elementos que não são pastas nem páginas. */
  properties: XmlElement[];
  items: TreeItem[];
}

/** Página embutida: `<file name="1_nome.ext">`. */
export interface TreePage {
  kind: 'page';
  name: string;
  extra: ExtraAttrs;
  page: CircuitPage;
}

export type TreeItem = TreeFolder | TreePage;

export type CircuitTreeKind = 'project' | 'project-template' | 'library';

/** Projeto, modelo de projeto ou biblioteca de símbolos (19.6). */
export interface CircuitTree {
  kind: CircuitTreeKind;
  creator?: string;
  version?: string;
  rootExtra: ExtraAttrs;
  root: TreeFolder;
  /** Elementos da raiz que não são a árvore. */
  extraElements: XmlElement[];
  origin: SourceFormat;
}

/** Aviso de leitura, mostrado ao usuário (classe desconhecida, unidade desconhecida...). */
export interface LoadWarning {
  kind: 'unknown-class' | 'unknown-unit' | 'unknown-section' | 'format';
  message: string;
  objectIdent?: string;
}
