/**
 * Ferramentas do mouse: cada modo de operação (selecionar e mover, ligar
 * conectores, mover segmentos, deslocar a vista, zoom por área, definir
 * conector) é uma ferramenta. O editor repassa os eventos para a ativa.
 */
import type { TextFonts } from '../text/roles.ts';
import type { DimensionDefaults } from './dimension.ts';
import type { Point, Rect } from '../geometry.ts';
import type { SnapKind, SnapSettings } from './snaps.ts';
import type { LinePlan, WireEnd } from '../lines/plan.ts';
import type { Shape } from '@sf/symbols';
import type { StrokeStyle } from '../graphics/graphic.ts';
import type { Pose } from '../placement.ts';
import type { InstrumentObject, InstrumentQuantity } from '@sf/document';
import type { TipColor } from '../instruments/instrument.ts';
import type { ConnectorRef } from '../couplings/labels.ts';
import type { LineItem, PlacedItem } from '../scene.ts';
import type { EditorState } from '../state.ts';
import type { InsertSource } from '../insert.ts';
import type { View } from '../viewport.ts';

/** Movimento mínimo, em pixels, para um clique virar arrasto. */
export const DRAG_PX = 4;
/** Tolerância de clique e raio de captura de conectores e linhas, em pixels. */
export const HIT_PX = 4;

export interface PointerInput {
  /** Posição na janela, em pixels CSS. */
  screen: Point;
  /** 0 esquerdo, 1 do meio, 2 direito. */
  button: number;
  shift: boolean;
  ctrl: boolean;
  alt: boolean;
}

/** Cursores de 4.6. */
export type Cursor = 'default' | 'crosshair' | 'move' | 'copy' | 'not-allowed' | 'grabbing' | 'zoom-in' | 'pointer';

/**
 * Pedidos do editor à interface: editar a caixa de texto recém-posta
 * (5.11); propriedades do instrumento virtual clicado na simulação (9.2);
 * propriedades de um diagrama de estados e escolha das grandezas de um
 * componente solto sobre ele (9.3).
 */
export type EditorRequest =
  | { kind: 'edit-text'; ident: string; fresh: boolean }
  | { kind: 'instrument'; ident: string }
  | { kind: 'diagram'; ident: string }
  | { kind: 'diagram-traces'; diagram: string; component: string };

/** O que uma ferramenta pode fazer no editor. */
export interface ToolHost {
  readonly state: EditorState;
  /** Passo da grade, em unidades da página. */
  readonly grid: number;
  /** Só liga conectores do mesmo tipo (5.2). */
  readonly sameTypesOnly: boolean;
  /** Circuito protegido (11.2): só seleção. */
  readonly locked: boolean;
  toPage(screen: Point): Point;
  setSelection(idents: Iterable<string>): void;
  setOverlay(overlay: Overlay): void;
  setCursor(cursor: Cursor): void;
  setView(view: View, remember?: boolean): void;
  /** Troca a ferramenta ativa. */
  setTool(tool: Tool): void;
  /** Volta para a ferramenta de seleção. */
  done(): void;
  moveSelection(dx: number, dy: number): void;
  copySelection(dx: number, dy: number): void;
  /** Linhas como ficam se a seleção andar (dx, dy). */
  movePreview(dx: number, dy: number): Pick<Overlay, 'lines' | 'followers'>;
  /** Linha nova de `from` a `to` pelo caminho dado, com as derivações necessárias. */
  addWire(from: WireEnd, to: WireEnd, path: readonly Point[]): void;
  segmentPlan(line: LineItem, index: number, d: number, chain: boolean): LinePlan;
  commit(label: string, plan: LinePlan): void;
  /** Derivação nova num ponto de linha, ou conector livre num ponto qualquer (5.3). */
  placeJunction(at: Point): void;
  /** Modo de rotação ou de escala ligado (teclas R e S, 5.8). */
  readonly poseMode: PoseMode | undefined;
  /** Objetos e linhas presas como ficam nas poses dadas. */
  posePreview(poses: ReadonlyMap<string, Pose>): Pick<Overlay, 'replaced' | 'lines'>;
  setPoses(label: string, poses: ReadonlyMap<string, Pose>): void;
  /** Atributos de traço para os elementos novos (5.11). */
  readonly strokeStyle: StrokeStyle;
  /** Encaixes de objeto ligados (5.10). */
  readonly snaps: SnapSettings;
  /** Mostrar o raio de encaixe em volta do mouse (4.8 Aparência). */
  readonly showSnapRadius: boolean;
  /** Proteger textos de conectores (5.10). */
  readonly protectConnectorTexts: boolean;
  /** Elemento gráfico novo, em unidades da página, já selecionado; devolve o ident. */
  addGraphic(shape: Shape): string;
  /** Cota nova (5.13), na camada padrão das cotas; devolve o ident. */
  addDimension(shape: Shape): string;
  /** Opções das cotas novas (4.8 Cotas). */
  readonly dimensionDefaults: DimensionDefaults;
  /** Fonte e altura dos textos novos por tipo (4.8 Textos). */
  readonly textFonts: TextFonts;
  /** Passo da grade para o encaixe ao desenhar (Aparência). */
  readonly snapGrid: number;
  /** Caixa de texto nova no ponto, já selecionada, para editar em seguida (5.11). */
  placeText(at: Point): string;
  /** Vértices novos (unidades da página) de uma linha ou polilinha gráfica. */
  setGraphicPoints(ident: string, points: readonly Point[], label: string): void;
  /** Instrumento virtual novo, já com as pontas (9.2); recebe um ident livre. */
  addInstrument(o: InstrumentObject): void;
  /** Ponta de um instrumento noutra extremidade; o universal sem grandeza recebe `quantity`. */
  setInstrumentTip(ident: string, which: TipColor, end: string, quantity?: InstrumentQuantity): void;
  moveInstrument(ident: string, dx: number, dy: number): void;
  request(r: EditorRequest): void;
  /** Escolhe um rótulo de ligação (10.6), ou nenhum. */
  focusLink(ref: ConnectorRef | undefined): void;
  /** Desloca o texto de um rótulo de ligação. */
  moveLink(ref: ConnectorRef, dx: number, dy: number): void;
  /** Insere da biblioteca, centrado no ponto da janela (4.3). */
  insertSource(src: InsertSource, screen: Point): string[];
  /** Prévia do que se vai inserir; sem fonte, apaga. */
  previewInsert(src: InsertSource | undefined, screen?: Point): void;
}

/** Modos de 5.8, mutuamente exclusivos. */
export type PoseMode = 'rotate' | 'scale';

/** Desenhos provisórios das ferramentas, sobre a página. */
export interface Overlay {
  /** Retângulo de seleção ou de zoom, em unidades da página. */
  rubber?: Rect;
  /** Deslocamento da seleção durante o arrasto; `copy` com Shift (5.1). */
  drag?: { dx: number; dy: number; copy: boolean };
  /** Objetos não selecionados que acompanham o arrasto (textos ligados, 5.12). */
  followers?: ReadonlySet<string>;
  /** Linhas em edição no lugar das da cena (vazia esconde a linha); chaves novas são linhas novas. */
  lines?: ReadonlyMap<string, readonly Point[]>;
  /** Derivações deslocadas ou novas. */
  junctions?: ReadonlyMap<string, Point>;
  /** Linha sendo traçada (5.2). */
  wire?: readonly Point[];
  /** Destino sob o mouse; `ok` falso mostra o proibido; `snap` é o encaixe usado (5.10). */
  target?: { at: Point; ok: boolean; snap?: SnapKind };
  /** Raio de encaixe em volta do mouse (5.10). */
  snapRadius?: { at: Point; r: number };
  /** Linhas de alinhamento entre conectores, durante o arrasto (5.10), e linhas auxiliares dos modos de rotação e escala (5.8). */
  guides?: readonly (readonly [Point, Point])[];
  /** Objetos desenhados numa pose provisória no lugar dos da cena (modos de rotação e escala, 5.8). */
  replaced?: ReadonlyMap<string, PlacedItem>;
  /** Texto junto ao mouse (ângulo, escala). */
  label?: { at: Point; text: string };
  /** Elemento gráfico sendo desenhado, em unidades da página (5.11). */
  shape?: Shape;
  /** Alças dos vértices da polilinha em edição (5.11). */
  handles?: readonly Point[];
  /**
   * Instrumento virtual provisório (9.2): o que está sendo inserido, ou um
   * existente (com ident, no lugar do da cena) com o mostrador ou uma ponta
   * arrastados; `loose` é a ponta que segue o mouse.
   */
  instrument?: { ident?: string; object: InstrumentObject; loose?: { which: TipColor; at: Point } };
  /** Diagrama de estados sob o componente arrastado: soltar ali escolhe as grandezas (9.3). */
  diagramDrop?: string;
  /** Rótulo de ligação arrastado (10.6), com o deslocamento. */
  link?: ConnectorRef & { dx: number; dy: number };
}

export interface Tool {
  down(e: PointerInput): void;
  move(e: PointerInput): void;
  up(e: PointerInput): void;
  /** Esc: interrompe a operação em curso; devolve false se não havia nenhuma. */
  cancel(): boolean;
}
