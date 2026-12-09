/**
 * Modelo de símbolo (19.4): camadas com elementos gráficos, conectores,
 * mostradores de valor e regras de animação. Coordenadas em unidades de
 * desenho de 0,25 mm, origem no canto superior esquerdo, y para baixo.
 */

/** Módulo M (1,5 mm = 6 unidades): passo da grade e base das medidas (20.4). */
export const M = 6;

/** Pontas de linha (19.4 `start-cap`/`end-cap`). */
export type Cap = 'arrow' | 'open' | 'ortho';

export interface Style {
  /** Cor do traço (CSS); padrão: cor do símbolo. */
  color?: string;
  /** Preenchimento (CSS); `'stroke'` usa a cor do traço. Ausente: sem preenchimento. */
  fill?: string;
  /** Espessura em unidades; padrão 1 (0,25 mm). */
  width?: number;
  dash?: Dash;
  /** Hachura das figuras fechadas (5.11): até dois padrões combinados. */
  hatch?: Hatch[];
  /** A hachura gira e escala com o objeto; ausente, fica alinhada à página. */
  hatchFollow?: boolean;
}

/** Padrão de hachura (5.11): linhas paralelas que cobrem a figura fechada. */
export interface Hatch {
  /** Cor (CSS); padrão: a do traço. */
  color?: string;
  dash?: Dash;
  /** Espessura em unidades; padrão 1. */
  width?: number;
  /** Ângulo das linhas em graus, anti-horário com y para cima. */
  angle: number;
  /** Distância entre as linhas, em unidades. */
  spacing: number;
}

/** Máximo de padrões de hachura combinados num elemento (5.11). */
export const HATCH_MAX = 2;

/** Tipos de cota (5.13). */
export type DimensionMode = 'horizontal' | 'vertical' | 'aligned' | 'angle' | 'flag';

/** Estilos de traço (19.4 `style`; `dashdot` é do formato próprio). */
export type Dash = 'dot' | 'dash' | 'dashdot';

export type Shape =
  | (Style & { kind: 'line'; x1: number; y1: number; x2: number; y2: number; start?: Cap; end?: Cap })
  | (Style & { kind: 'polyline'; points: number[]; closed?: boolean; start?: Cap; end?: Cap })
  | (Style & { kind: 'rect'; x: number; y: number; w: number; h: number })
  | (Style & { kind: 'circle'; cx: number; cy: number; r: number })
  | (Style & { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number })
  /**
   * Arco de `start` a `end` em graus, sentido anti-horário com y para cima
   * (como em 19.4). Com `ry`, arco de elipse (raio horizontal `r`).
   * `closure` fecha e preenche o setor (pelo centro) ou o segmento (pela corda).
   */
  | (Style & { kind: 'arc'; cx: number; cy: number; r: number; ry?: number; start: number; end: number; closure?: 'sector' | 'segment' })
  /** Imagem (5.11): `src` é um endereço de dados (embutida) ou o caminho do arquivo (vinculada). */
  | (Style & { kind: 'image'; x: number; y: number; w: number; h: number; src: string })
  /**
   * Cota (5.13). Pontos: lineares e bandeira [x1, y1, x2, y2, tx, ty];
   * angular [cx, cy, x1, y1, x2, y2, tx, ty]; (tx, ty) é o clique do texto.
   */
  | (Style & {
      kind: 'dimension';
      mode: DimensionMode;
      points: number[];
      /** Valor manual (sem ele, cota automática) ou texto da bandeira. */
      text?: string;
      /** mm, cm, m ou in nas lineares; ° ou rad na angular. Padrão mm ou °. */
      unit?: string;
      showUnit?: boolean;
      /** Casas decimais do valor automático; padrão 1. */
      decimals?: number;
      /** Fator de escala do desenho (2 para um desenho em 1:2); padrão 1. */
      factor?: number;
      /** Altura do texto em unidades; padrão 10 (2,5 mm). */
      size?: number;
      /** Fonte do texto; sem ela, a dos símbolos. */
      font?: string;
    })
  | (Style & {
      kind: 'text';
      x: number;
      y: number;
      text: string;
      /** Altura da fonte em unidades. */
      size: number;
      align?: 'left' | 'center' | 'right';
      valign?: 'top' | 'middle' | 'bottom';
      bold?: boolean;
      rotation?: number;
      /** Designação interna de um conector (20.4): some com a opção de exibir designações desligada (5.6). */
      role?: 'designation';
    });

/**
 * Vínculo de uma transformação a uma variável do modelo:
 * valor efetivo = k · (variável − base). Com `base` 0 é o multiplicador de 19.4.
 */
export interface VarLink {
  v: string;
  k: number;
  base?: number;
}

/** Condição sobre variáveis (19.4 `if`): comparação simples ou combinação. */
export type Condition =
  | { v: string; op: '=' | '!=' | '<' | '<=' | '>' | '>='; value: number }
  | { and: Condition[] }
  | { or: Condition[] };

export interface SymbolLayer {
  /** Nome da camada (chave das regras de animação). */
  id: string;
  shapes: Shape[];
  /** Mostrada só quando a condição vale (regras ValueChanged de 19.4). Ausente: sempre. */
  when?: Condition;
  /** Ponto de referência: centro de rotação e escala. */
  ref?: { x: number; y: number };
  /** Deslocamento contínuo em unidades. */
  move?: { x?: VarLink; y?: VarLink };
  /** Escala contínua: fator = 1 + valor efetivo. */
  scale?: { x?: VarLink; y?: VarLink };
  /** Rotação contínua em graus (sentido horário na tela). */
  rotate?: VarLink;
  /** Preenchimento com opacidade pela variável (0 a 1), como `color-layers`. */
  glow?: { v: string; color: string };
}

/** Tipos de conector do símbolo (19.4). */
export type ConnectorType =
  | 'pneumatic'
  | 'hydraulic'
  | 'electric'
  | 'digital'
  | 'mechanical'
  | 'rotational'
  | 'grafcet'
  | 'electric-label'
  | 'mechanical-label'
  | 'prop-electric-label'
  | 'rotational-label';

/** Sentido em que a linha sai do conector. */
export type Direction = 'n' | 's' | 'e' | 'w';

export interface SymbolConnector {
  /** Nome do conector no modelo (`connector ident` do Anexo A). */
  name: string;
  type: ConnectorType;
  x: number;
  y: number;
  dir: Direction;
  /** Texto impresso junto ao conector (20.4), por exemplo "1", "P", "13". */
  designation?: string;
  /** Camada a que pertence; o conector acompanha o deslocamento dela. Ausente: fixo. */
  layer?: string;
}

/** Tipos de ligação que recebem linhas (os demais se acoplam por rótulo, 10.1). */
export const WIRED: ReadonlySet<ConnectorType> = new Set(['pneumatic', 'hydraulic', 'electric', 'digital', 'mechanical', 'rotational', 'grafcet']);

/** Mostrador de valor embutido (8.7, 19.4 `value-display`). */
export interface ValueDisplay {
  /** Saída do modelo mostrada. */
  v: string;
  x: number;
  y: number;
  size: number;
  align?: 'left' | 'center' | 'right';
  /** Fator aplicado ao valor em SI antes de mostrar (por exemplo 1e-5 para bar). */
  scale?: number;
  /** Somado depois do fator (por exemplo −273,15 para °C a partir de K). */
  offset?: number;
  /** Casas decimais; 'auto': inteiro sem casas, senão até 3, sem zeros no fim. */
  decimals?: number | 'auto';
  prefix?: string;
  suffix?: string;
  /** Também no modo de edição. */
  edit?: boolean;
  abs?: boolean;
}

export interface SymbolDef {
  width: number;
  height: number;
  layers: SymbolLayer[];
  connectors: SymbolConnector[];
  displays: ValueDisplay[];
  /** Valores das variáveis de animação fora da simulação (posição de repouso). */
  rest: Record<string, number>;
}

/** Dados de um componente que o desenho pode usar. */
export interface SymbolContext {
  classId: string;
  /** Parâmetros como gravados no componente (texto). */
  params: Readonly<Record<string, string>>;
  /** Configuração dos editores (5.7), no formato do núcleo (D47). */
  config?: unknown;
  /** Variante do catálogo, para as classes com o mesmo id e desenhos diferentes (D129). */
  variant?: number;
}

export type SymbolFactory = (ctx: SymbolContext) => SymbolDef;
