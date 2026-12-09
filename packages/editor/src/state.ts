/** Estado observável de um editor de página. */
import type { CircuitObject, CircuitPage, DrawingFrame } from '@sf/document';
import type { SymbolDef } from '@sf/symbols';
import type { Matrix, Point, Rect } from './geometry.ts';
import type { ConnectorRef } from './couplings/labels.ts';
import type { FrameLayout } from './frame/layout.ts';
import type { Scene } from './scene.ts';
import type { Cursor, Overlay, PoseMode } from './tools/tool.ts';
import type { ScreenSize, View } from './viewport.ts';

/**
 * Símbolo arrastado da biblioteca ou preso ao cursor, antes de soltar (4.3):
 * o de uma classe, ou os objetos de um símbolo de biblioteca do usuário,
 * desenhados com o deslocamento até o mouse.
 */
export type InsertPreview =
  | { kind: 'class'; classId: string; symbol: SymbolDef; matrix: Matrix }
  | { kind: 'objects'; objects: readonly CircuitObject[]; scene: Scene; dx: number; dy: number };

/** Quadro de desenho em efeito na página (6.2): o dela ou o herdado, já desenhado sobre a folha. */
export interface FrameView {
  frame: DrawingFrame;
  /** O quadro paramétrico. */
  layout?: FrameLayout;
  /** Os objetos da página usada como quadro. */
  scene?: Scene;
}

export interface EditorState {
  page: CircuitPage;
  scene: Scene;
  /** Folha de desenho (19.2), em unidades da página. */
  sheet: Rect;
  /** Quadro de desenho (6.2), desenhado sob os objetos. */
  frame?: FrameView;
  /** Idents dos objetos selecionados, do nível da página. */
  selection: ReadonlySet<string>;
  view: View;
  /** Tamanho da janela, em pixels CSS. */
  size: ScreenSize;
  overlay: Overlay;
  insert?: InsertPreview;
  cursor: Cursor;
  /** Último ponto do mouse na página (coordenadas da barra de status, 4.1). */
  pointer?: Point;
  canUndo: boolean;
  canRedo: boolean;
  undoLabel?: string;
  redoLabel?: string;
  /** Há alterações desde a última gravação. */
  modified: boolean;
  /** Modo de rotação ou de escala ligado (5.8). */
  poseMode?: PoseMode;
  /** Rótulo de ligação escolhido com o mouse (10.6): as setas o movem. */
  linkFocus?: ConnectorRef;
}
