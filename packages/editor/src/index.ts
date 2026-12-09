/**
 * @sf/editor: editor de páginas sem interface gráfica (seções 4 e 5). A
 * interface cria um `PageEditor` por página aberta, repassa os eventos do
 * mouse e do teclado e desenha o estado com `paint`.
 */
export * from './geometry.ts';
export { placedSize, placementMatrix, reorient, mirrored, normalAngle, poseOf, type Anchor, type Pose, type Size } from './placement.ts';
export {
  SceneBuilder,
  symbolFor,
  components,
  connectorKeys,
  junctionEnd,
  linesAt,
  withLinkedTexts,
  acceptsLine,
  JUNCTION_MAX,
  type Scene,
  type SceneItem,
  type PlacedItem,
  type ComponentItem,
  type GroupItem,
  type TextItem,
  type LineItem,
  type JunctionItem,
  type EndPoint,
  type PlacedConnector,
  type Termination,
  terminationsFor,
  DIR_ANGLE,
} from './scene.ts';
export { itemAt, itemsInRect, connectorAt, endAt, lineAt, graphicAt, diagramAt, type ConnectorHit, type LineHit } from './hit.ts';
export * as polyline from './lines/polyline.ts';
export { route, routeCost, crosses, overlaps, type RouteEnd } from './lines/route.ts';
export { LinePlan, planMove, planWire, planDelete, planSegmentMove, splitLine, type WireEnd, type NewLine, type NewJunction } from './lines/plan.ts';
export * from './viewport.ts';
export type { EditorState, FrameView, InsertPreview } from './state.ts';
export * from './frame/layout.ts';
export { paintFrame } from './frame/paint.ts';
export { type InsertSource, insertSourceOf } from './insert.ts';
export { DRAG_PX, HIT_PX, type Cursor, type Overlay, type PointerInput, type PoseMode, type Tool, type ToolHost } from './tools/tool.ts';
export { ROTATE_STEP, SCALE_STEP, stepScale } from './tools/pose.ts';
export { PageEditor, NEW_TEXT, LABEL_MAX, type AlignMode, type ConductionOptions, type EditorOptions, type EditorRequest, type LinkLabelChange, type WheelInput } from './editor.ts';
export * from './couplings/labels.ts';
export * from './couplings/ruler.ts';
export * from './graphics/graphic.ts';
export * from './graphics/symbol-file.ts';
export { DrawTool, TextTool, shapeFrom, drawPoint, type DrawOptions } from './tools/draw.ts';
export { DEFAULT_SNAPS, SNAP_KINDS, snapPoint, type SnapKind, type SnapSettings } from './tools/snaps.ts';
export { applyLayers, factoryLayers, LAYER_COUNT, type LayerDef, layerEntries, layerOf, nodeLayers, tableOf, withNodeLayers } from './layers.ts';
export type { LayerView } from './scene.ts';
export { type AutoDirections, planAutoConnect, segmentCrossesRect } from './lines/auto-connect.ts';
export { DEFAULT_TEXT_FONTS, type RoleFont, type TextFonts, type TextRole } from './text/roles.ts';
export { JUMP_R, lineJumps } from './lines/jumps.ts';
export { DEFAULT_DIMENSIONS, type DimensionDefaults, dimensionShape } from './tools/dimension.ts';
export { SELECT_KINDS, type SelectKind, selectKindOf } from './selection-filter.ts';
export { VertexTool, withVertices } from './tools/vertices.ts';
export { paint, paintScene, warningAnchor, LIGHT_PALETTE, type ConnectorLabels, type DesignationFrames, type Palette, type PaintOptions, type Relabel, type SimulationPaint } from './paint.ts';
export * from './simulation/colors.ts';
export * from './simulation/quantities.ts';
export * from './simulation/flow.ts';
export { RecordingContext, parseColor, parseFont, type Drawing, type DrawOp, type ClipPath, type FontInfo, type Rgba, type Segment, type StrokeInfo } from './export/recorder.ts';
export { drawingToSvg, type SvgOptions } from './export/svg.ts';
export { drawingsToPdf, encodeText, pdfFontName, PT_PER_MM, type PdfImage, type PdfOptions, type PdfPage } from './export/pdf.ts';
export * from './export/page.ts';
export { dashPolyline, drawingToWmf, flatten, type WmfOptions } from './export/wmf.ts';
export * from './export/images.ts';
export * from './export/raster.ts';
export { parseMarkup, runsWidth, roughMeasure, canvasMeasure, SCRIPT_SCALE, type Run, type TextMeasure } from './text/markup.ts';
export * from './text/textbox.ts';
export * from './text/markers.ts';
export { cssColor, drawTextItem } from './text/draw.ts';
export { EDITOR_CONFIG, editorConfigOf } from './editor-config.ts';
export * from './properties/params.ts';
export * from './properties/component.ts';
export * from './properties/line.ts';
export * as valveEditor from './properties/valve.ts';
export * as cylinderEditor from './properties/cylinder.ts';
export * from './check/index.ts';
export * from './simulation/actuation.ts';
export * from './instruments/instrument.ts';
export { drawInstrument, type InstrumentLook } from './instruments/draw.ts';
export * from './diagrams/diagram.ts';
export { drawDiagram, type DiagramLook } from './diagrams/draw.ts';
export * from './grafcet/index.ts';
export * from './cad/references.ts';
export { splitForTerminal, terminalPlace, TERMINAL_HALF } from './cad/terminals.ts';
export { type ClickOptions } from './tools/click.ts';
export { orthoEnd, parallels } from './tools/span.ts';
export * from './cad/project.ts';
export * from './cad/strips.ts';
export * from './cad/wiring.ts';
export * from './cad/cables.ts';
export * from './cad/mechanical.ts';
export * from './cad/contacts.ts';
export * from './cad/decoration.ts';
export * from './cad/table.ts';
export * from './cad/report.ts';
export * from './cad/function-diagram.ts';
export * from './cad/dxf.ts';
