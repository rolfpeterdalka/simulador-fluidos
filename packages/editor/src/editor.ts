/**
 * Editor de uma página (seção 5), sem interface gráfica: documento com
 * desfazer (5.15), cena, seleção, vista e a ferramenta ativa do mouse. A
 * interface repassa os eventos em pixels da janela e desenha `state` com
 * `paint`. Cada operação de edição é uma receita de `@sf/document`.
 */
import {
  type CircuitObject,
  type GroupObject,
  type CircuitPage,
  type DiagramObject,
  type DiagramProps,
  type DiagramTrace,
  type InstrumentObject,
  type InstrumentProps,
  type InstrumentQuantity,
  commands,
  connectIdent,
  createComponent,
  drawingFrameOf,
  drawingModule,
  drawingSize,
  frameObjects,
  hasFrame,
  type PageDivisions,
  pageDivisions,
  type PageProperties,
  EditHistory,
  endpointObject,
  findObject,
  walkObjects,
  identOf,
  JUNCTION_PREFIX,
  nextAutoDesignation,
  linkedMain,
  nextIdent,
  parseLabelLink,
  syncLinkedLabels,
  OBJECT_PREFIX,
  type PageInfo,
  type Recipe,
  type TextBoxObject,
  type ComponentObject,
  bindingIndex,
  cleanNumber,
  DEFAULT_LAYER,
  type DrawingLayer,
  FRAME_LAYER,
  type TerminalBridge,
} from '@sf/document';
import { DISTANCE_RULE } from '@sf/circuit';
import { CABLE, INTERRUPTION, TERMINAL } from '@sf/catalog';
import { splitForTerminal, terminalPlace } from './cad/terminals.ts';
import { type ClickOptions, ClickTool } from './tools/click.ts';
import { orthoEnd, parallels, SpanTool } from './tools/span.ts';
import { type BridgeInfo, type TerminalTarget, terminalBridges, terminalTargets } from './cad/wiring.ts';
import { cableLines } from './cad/cables.ts';
import { MECHANICAL_LINK, mechanicalLinksOf } from './cad/mechanical.ts';
import { current, produce } from 'immer';
import { type DimensionMode, M, type Shape, standardSymbols, type SymbolRegistry } from '@sf/symbols';
import { DEFAULT_DIMENSIONS, type DimensionDefaults, DimensionTool } from './tools/dimension.ts';
import { type CheckCode, type CheckContext, checkDrawing, type CheckMessage, selectableOf } from './check/index.ts';
import { apply as applyMatrix, contains, inflate, type Point, type Rect, rotate, snap, union as unionRect } from './geometry.ts';
import { createGraphic, DEFAULT_STROKE, fillable, type GraphicKind, graphicXml, moveShape, shapeBounds, type StrokeStyle, withoutFill, withStroke } from './graphics/graphic.ts';
import { type ConnectorRef, linkLabelAt } from './couplings/labels.ts';
import { isRuler, type RulerMark, rulerPlacement, rulerSnap } from './couplings/ruler.ts';
import { connectorAt, diagramAt, graphicAt, lineAt } from './hit.ts';
import { DIAGRAM_CLASS, DIAGRAM_H, DIAGRAM_W, type DiagramItem } from './diagrams/diagram.ts';
import { LinePlan, objectOf, planDelete, planMove, planSegmentMove, planWire, previewOf, splitLine, styleOf, type WireEnd } from './lines/plan.ts';
import { relative, same, snapOnSegment } from './lines/polyline.ts';
import { route } from './lines/route.ts';
import { mirrorAxis, mirrored, normalAngle, pivotOnPage, placedSize, placementMatrix, type Pose, poseOf, reorient, turnAxis } from './placement.ts';
import { type ComponentItem, type EndPoint, type GroupItem, junctionEnd, type LineItem, type PlacedConnector, type PlacedItem, type SceneItem, SceneBuilder, symbolFor, terminationsFor, withDescendants, withLinkedTexts } from './scene.ts';
import type { EditorState, FrameView, InsertPreview } from './state.ts';
import { layoutFrame } from './frame/layout.ts';
import { type InsertSource, insertSourceOf } from './insert.ts';
import { PlaceTool } from './tools/place.ts';
import type { Scene } from './scene.ts';
import { typeOf, wirePath } from './tools/connect.ts';
import { JunctionTool } from './tools/junction.ts';
import { type Actuation, actuationOf, sideAt, simulatedAt } from './simulation/actuation.ts';
import { SimulationTool } from './simulation/tool.ts';
import { type ComponentChanges, designationShown, hasChanges, isDocumented, writeComponentChanges } from './properties/component.ts';
import type { DisplayUnits } from './properties/params.ts';
import { nextStepName, STEP } from './grafcet/chart.ts';
import { hasLineChanges, type LineChanges, type LineFields, lineFields, writeLineChanges } from './properties/line.ts';
import { type TextEnvironment, type TextScope, textScope } from './text/markers.ts';
import { type TextMeasure } from './text/markup.ts';
import { DEFAULT_TEXT_FONTS, type TextFonts, type TextRole } from './text/roles.ts';
import { createTextBox, DEFAULT_TEXT_STYLE, DESIGNATION_STYLE, displayedText, linkTargets as linkTargetsOf, readText, textContent, textSize, type TextStyle, XREF_LABEL, XREF_TARGET, CONTACT_IMAGE } from './text/textbox.ts';
import { type DrawOptions, DrawTool, TextTool } from './tools/draw.ts';
import { VertexTool, withVertices } from './tools/vertices.ts';
import { SelectTool } from './tools/select.ts';
import { type Cursor, type EditorRequest, HIT_PX, type Overlay, type PointerInput, type PoseMode, type Tool, type ToolHost } from './tools/tool.ts';
import { InsertInstrumentTool, TipTool } from './tools/instrument.ts';
import { type InstrumentItem, instrumentAt, TIP_GRAB, tipAt, type TipColor } from './instruments/instrument.ts';
import { PanTool, ZoomAreaTool } from './tools/view-tools.ts';
import { DEFAULT_SNAPS, type SnapSettings } from './tools/snaps.ts';
import { type LayerDef, layerEntry } from './layers.ts';
import { type AutoDirections, planAutoConnect } from './lines/auto-connect.ts';
import type { LayerView } from './scene.ts';
import { type SelectKind, selectKindOf } from './selection-filter.ts';
import { fit, pan, type ScreenSize, toPage, type View, visibleRect, withPercent, zoomAt } from './viewport.ts';

export interface EditorOptions {
  symbols?: SymbolRegistry;
  /** Passo da grade, em unidades da página; padrão M (5.10). */
  grid?: number;
  /** Só liga conectores do mesmo tipo (5.2); padrão ligado. */
  sameTypesOnly?: boolean;
  /** Medida dos textos (a do Canvas na interface); padrão aproximada. */
  measure?: TextMeasure;
}

export type { EditorRequest } from './tools/tool.ts';

/** Conteúdo da caixa de texto recém-posta (5.11). */
export const NEW_TEXT = 'Texto';

/** Grava parâmetros dados como texto (os da classe já vêm gravados). */
/** Linhas de condução e de potencial (6.5, 6.6). */
export interface ConductionOptions {
  /** Tipo das linhas (pneumatic, hydraulic, electric, digital, grafcet). */
  type: string;
  count?: number;
  /** Distância entre as paralelas, em unidades. */
  spacing?: number;
  /** Aparência das pontas: derivação (padrão) ou interrupção. */
  start?: 'junction' | 'interruption';
  end?: 'junction' | 'interruption';
  /** Identificação das interrupções de cada paralela. */
  names?: readonly string[];
  /** Representação das interrupções. */
  look?: string;
  /** Nome da edição (desfazer). */
  label?: string;
}

/** Próxima identificação com o prefixo (W1, W2…), olhando as da página. */
function nextDesignation(objects: readonly CircuitObject[], prefix: string): string {
  let n = 0;
  for (const o of walkObjects(objects)) {
    const v = (o.kind === 'component' || o.kind === 'group') && o.dki?.designation?.value;
    const m = v ? new RegExp(`^${prefix}(\\d+)$`).exec(v) : null;
    if (m) n = Math.max(n, Number(m[1]));
  }
  return `${prefix}${n + 1}`;
}

function setParams(c: ComponentObject, params: Readonly<Record<string, string>>): void {
  for (const [ident, value] of Object.entries(params)) {
    const p = c.parameters.find((x) => x.ident === ident);
    if (p) p.value = value;
    else c.parameters.push({ ident, value });
  }
}

/** Giro da interrupção (graus, sentido horário) para seguir a linha que chega à ponta `end` vinda de `before`. */
function continuation(end: Point, before: Point): number {
  if (end.x > before.x) return 0;
  if (end.x < before.x) return 180;
  return end.y > before.y ? 90 : 270;
}

/** Componente, grupo ou texto pelo ident, também dentro de grupos. */
function placedIn(items: readonly SceneItem[], ident: string): PlacedItem | undefined {
  for (const i of items) {
    if (i.kind === 'line' || i.kind === 'junction' || i.kind === 'instrument' || i.kind === 'diagram') continue;
    if (i.ident === ident) return i;
    if (i.kind === 'group') {
      const found = placedIn(i.children, ident);
      if (found) return found;
    }
  }
  return undefined;
}

/** Alinhar (5.8): pela esquerda, centro horizontal, direita, topo, centro vertical ou base do conjunto. */
export type AlignMode = 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom';

/** Posição gravada de um objeto. */
type Placement = { x1: number; y1: number; width: number; height: number; rotation: number; scaleX: number; scaleY: number };

export interface WheelInput {
  screen: Point;
  dx: number;
  dy: number;
  ctrl: boolean;
  shift: boolean;
}

/** Mudança de um rótulo de ligação: só os campos presentes mudam. */
export interface LinkLabelChange {
  label?: string;
  /** Moldura própria; `undefined` presente = a da exibição. */
  frame?: boolean | undefined;
  /** Volta à posição automática. */
  automatic?: boolean;
  /** "ident.conector" do principal; vazio desfaz o vínculo. */
  link?: string | undefined;
}

/** Comprimento máximo de um rótulo (3.5). */
export const LABEL_MAX = 32;

/** Fator de zoom por unidade de rolagem da roda. */
const WHEEL_ZOOM = 1.0015;
/** Vistas lembradas para "Última vista". */
const VIEW_MEMORY = 20;

function sheetOf(page: CircuitPage): Rect {
  const s = drawingSize(page.properties);
  return { x: 0, y: 0, w: s.width, h: s.height };
}

function sameSet(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  return a.size === b.size && [...a].every((x) => b.has(x));
}

/** Idents novos para os objetos copiados: "O" para objetos e linhas com modelo, "J" para derivações. */
function renameAll(objects: readonly CircuitObject[], page: CircuitPage): Map<string, string> {
  let o = Number(nextIdent(page.objects, OBJECT_PREFIX).slice(OBJECT_PREFIX.length));
  let j = Number(nextIdent(page.objects, JUNCTION_PREFIX).slice(JUNCTION_PREFIX.length));
  const map = new Map<string, string>();
  const visit = (x: CircuitObject) => {
    if (x.kind === 'junction') map.set(x.ident, `${JUNCTION_PREFIX}${j++}`);
    else if (x.kind === 'component' || x.kind === 'group' || x.kind === 'text-box' || x.kind === 'line' || x.kind === 'instrument' || x.kind === 'diagram') map.set(x.ident, `${OBJECT_PREFIX}${o++}`);
    if (x.kind === 'group') x.children.forEach(visit);
  };
  objects.forEach(visit);
  return map;
}

/**
 * Cópia com idents novos, identificação automática nova e deslocada; as
 * ligações seguem as pontas (5.1, 3.6). As pontas de um instrumento virtual
 * e as curvas de um diagrama de estados copiados vão para as cópias dos
 * objetos copiados com eles, ou ficam onde estavam.
 */
function cloneObject(o: CircuitObject, names: ReadonlyMap<string, string>, designation: () => string, dx: number, dy: number): CircuitObject {
  const copy = structuredClone(o) as CircuitObject;
  const rename = (id: string) => names.get(id) ?? id;
  const end = (e: string) => {
    const object = endpointObject(e);
    return rename(object) + e.slice(object.length);
  };
  const visit = (x: CircuitObject) => {
    if (x.kind === 'component' || x.kind === 'group' || x.kind === 'text-box' || x.kind === 'junction' || x.kind === 'instrument' || x.kind === 'diagram') {
      x.ident = rename(x.ident);
      x.x1 += dx;
      x.y1 += dy;
    }
    if (x.kind === 'diagram') for (const t of x.traces) t.object = rename(t.object);
    if (x.kind === 'instrument') {
      if (x.red) x.red = end(x.red);
      if (x.black) x.black = end(x.black);
    }
    if (x.kind === 'line') x.ident = rename(x.ident);
    // Secundário copiado junto com o principal: o vínculo vai para a cópia do principal (5.12).
    if (x.kind === 'component') for (const b of x.connectors) if (b.labelLink) b.labelLink = end(b.labelLink);
    if (x.kind === 'text-box' && x.linkRefs) x.linkRefs = x.linkRefs.split(/([\s,]+)/).map(rename).join('');
    if (x.kind === 'connect') {
      x.con1 = end(x.con1);
      x.con2 = end(x.con2);
      x.ident = connectIdent(x.con1, x.con2);
      if (x.lineRef) x.lineRef = rename(x.lineRef);
    }
    if (x.kind === 'component' && x.objectRef) {
      const display = x.dki?.designation?.displayRef;
      const shown = display === undefined ? undefined : names.get(display);
      x.dki = { ...x.dki, designation: { value: designation(), auto: true, ...(shown ? { displayRef: shown } : {}) } };
    }
    if (x.kind === 'group') x.children.forEach(visit);
  };
  visit(copy);
  return copy;
}

/** Ponta para o roteador: derivações e pontas sem direção saem para qualquer lado. */
const routeEnd = (e: EndPoint) => ({ at: e.at, ...(e.junction || !e.dir ? {} : { dir: e.dir }) });

export class PageEditor implements ToolHost {
  readonly history: EditHistory<CircuitPage>;
  readonly grid: number;
  /** Passo da grade visível e do encaixe ao desenhar (opções, Aparência); padrão o da retícula. */
  snapGrid: number = M;
  /** Fonte e altura dos textos novos por tipo (opções, Textos). */
  textFonts: TextFonts = DEFAULT_TEXT_FONTS;
  /** Fonte padrão (opções, Aparência): a dos textos novos sem fonte própria. */
  defaultFont = 'Arial';
  /** Só liga conectores do mesmo tipo (5.2); muda com as opções (4.8). */
  sameTypesOnly: boolean;
  readonly #symbols: SymbolRegistry;
  /** Cenas dos símbolos de biblioteca na prévia da inserção (4.3), à parte da cena da página. */
  #previewScenes?: SceneBuilder;
  readonly #sourceScenes = new WeakMap<readonly CircuitObject[], Scene>();
  readonly #scenes: SceneBuilder;
  readonly #measure: TextMeasure | undefined;
  readonly #select: SelectTool;
  readonly #listeners = new Set<() => void>();
  readonly #requests = new Set<(r: EditorRequest) => void>();
  #stroke: StrokeStyle = DEFAULT_STROKE;
  /** Encaixes de objeto (5.10); mudam com as opções internas (4.8). */
  snaps: SnapSettings = DEFAULT_SNAPS;
  /** Raio de encaixe visível (4.8 Aparência). */
  showSnapRadius = false;
  /** Colar mantém a camada original dos objetos; desligado, vão para a camada ativa (5.10). */
  keepLayerOnPaste = true;
  /** Proteger textos de conectores (5.10): o texto ligado não se move sozinho; clicar nele seleciona o símbolo. */
  protectConnectorTexts = false;
  /** Conexão automática ao soltar símbolos (5.4, Shift+A). */
  autoConnect = false;
  /** Direções da conexão automática por tipo de conector (opções, 4.8). */
  autoDirections: AutoDirections = {};
  readonly #views: View[] = [];
  #state: EditorState;
  #tool: Tool;
  /** Ferramenta durante a simulação (8.1); ausente na edição. */
  #simulation?: SimulationTool;
  #sized = false;
  /** O primeiro tamanho enquadra os objetos em vez da folha (fitOnShow). */
  #fitObjects = false;
  /** Objetos da página usada como quadro (6.2), numa cena à parte. */
  #frameScenes?: SceneBuilder;
  #frameMemo?: { props: PageProperties; env: TextEnvironment; w: number; h: number; view: FrameView | undefined };

  constructor(page: CircuitPage, options: EditorOptions = {}) {
    this.#symbols = options.symbols ?? standardSymbols();
    this.grid = options.grid ?? M;
    this.sameTypesOnly = options.sameTypesOnly ?? true;
    this.#measure = options.measure;
    this.#scenes = new SceneBuilder(this.#symbols, this.grid, options.measure);
    this.history = new EditHistory(page);
    const size = { width: 800, height: 600 };
    const sheet = sheetOf(page);
    this.#state = {
      page,
      scene: this.#scenes.build(page),
      sheet,
      ...this.#frameField(page, sheet),
      selection: new Set(),
      view: fit(sheet, size),
      size,
      overlay: {},
      cursor: 'default',
      ...this.#historyFlags(),
    };
    this.#select = new SelectTool(this);
    this.#tool = this.#select;
    this.history.subscribe((p) => this.#pageChanged(p));
  }

  get poseMode(): PoseMode | undefined {
    return this.#state.poseMode;
  }

  /** Liga ou desliga o modo de rotação ou de escala (teclas R e S, 5.8); ligar um desliga o outro. */
  togglePoseMode(mode: PoseMode): void {
    this.#set({ poseMode: this.#state.poseMode === mode ? undefined : mode });
  }

  get state(): EditorState {
    return this.#state;
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Pedidos à interface (abrir a edição de um texto novo). */
  onRequest(fn: (r: EditorRequest) => void): () => void {
    this.#requests.add(fn);
    return () => this.#requests.delete(fn);
  }

  // ── Ferramentas (ToolHost) ──────────────────────────────────────────

  toPage(screen: Point): Point {
    return toPage(this.#state.view, screen);
  }

  /** Alvo de um clique durante a simulação (8.5): o componente sob o mouse e o que o clique faz nele. */
  simulationTarget(screen: Point): { ident: string; actuation: Actuation } | undefined {
    const p = this.toPage(screen);
    const item = simulatedAt(this.#state.scene, p, HIT_PX / this.#state.view.zoom);
    const actuation = item ? actuationOf(item.object, sideAt(item, p)) : undefined;
    return item && actuation ? { ident: item.ident, actuation } : undefined;
  }

  /** Componente sob o ponto da janela, também dentro de grupos (duplo clique, 5.9, 5.12). */
  componentAt(screen: Point): string | undefined {
    const p = this.toPage(screen);
    const margin = HIT_PX / this.#state.view.zoom;
    // De cima para baixo; elementos gráficos pelo traço (5.11); textos também.
    const find = (items: readonly SceneItem[]): string | undefined => {
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i] as SceneItem;
        if (it.kind === 'group') {
          const inner = find(it.children);
          if (inner) return inner;
        } else if (it.kind === 'component' ? (it.graphic ? graphicAt(it, p, margin) : contains(it.bounds, p, margin)) : it.kind === 'text' && contains(it.bounds, p, margin)) return it.ident;
      }
      return undefined;
    };
    return find(this.#state.scene.items);
  }

  /** Componente, grupo ou texto pelo ident, também dentro de grupos. */
  itemOf(ident: string): PlacedItem | undefined {
    return placedIn(this.#state.scene.items, ident);
  }

  /** Conector de componente sob o ponto, também com terminação (duplo clique, 5.6). */
  connectorUnder(screen: Point): { ident: string; key: string } | undefined {
    const hit = connectorAt(this.#state.scene, this.toPage(screen), HIT_PX / this.#state.view.zoom, true);
    return hit ? { ident: hit.item.ident, key: hit.connector.key } : undefined;
  }

  /**
   * Grava o diálogo do conector (5.6) numa edição. Terminação só no conector
   * livre e do tipo que a aceita; senão, erro com a mensagem para o usuário.
   */
  applyConnectorProperties(ident: string, key: string, props: commands.ConnectorProps): void {
    const c = this.#state.scene.components.get(ident)?.connectors.find((k) => k.key === key);
    if (!c) throw new Error(`conector ${ident}.${key} não encontrado`);
    if (props.termination) {
      if (!terminationsFor(c.type).includes(props.termination)) throw new Error('Este conector não aceita essa terminação.');
      if (!c.termination && this.#state.scene.attached.has(`${ident}.${key}`)) throw new Error('Para pôr uma terminação, primeiro remova a linha do conector.');
    }
    this.apply('Conector', (p) => commands.setConnectorProperties(p, ident, key, props));
  }

  setSelection(idents: Iterable<string>): void {
    const selection = new Set(idents);
    if (!sameSet(selection, this.#state.selection) || this.#state.linkFocus) this.#set({ selection, linkFocus: undefined });
  }

  // ── Rótulos de ligação (3.5, 10.6) ──────────────────────────────────

  /** Texto de rótulo de ligação sob o ponto (duplo clique abre o diálogo dele). */
  linkLabelUnder(screen: Point): ConnectorRef | undefined {
    const hit = linkLabelAt(this.#state.scene, this.toPage(screen), HIT_PX / this.#state.view.zoom);
    return hit ? { ident: hit.item.ident, key: hit.connector.key } : undefined;
  }

  /** Escolhe o rótulo (a seleção de objetos se desfaz) ou nenhum. */
  focusLink(ref: ConnectorRef | undefined): void {
    const f = this.#state.linkFocus;
    if (f?.ident === ref?.ident && f?.key === ref?.key && (!ref || !this.#state.selection.size)) return;
    this.#set({ linkFocus: ref, ...(ref ? { selection: new Set<string>() } : {}) });
  }

  /** Desloca o texto do rótulo a partir de onde está; posição automática quando volta a 0. */
  moveLink(ref: ConnectorRef, dx: number, dy: number): void {
    const o = this.#state.scene.components.get(ref.ident)?.object;
    const b = o?.connectors[bindingIndex(o.connectors, ref.key)];
    if (!b?.label || (!dx && !dy)) return;
    const x = (b.labelDx ?? 0) + dx;
    const y = (b.labelDy ?? 0) + dy;
    this.apply('Mover rótulo', (p) => commands.setConnectorProperties(p, ref.ident, ref.key, { labelDx: x || undefined, labelDy: y || undefined }));
  }

  /** Réguas de distância (10.3) entre as dadas, soltas perto de um cilindro: encaixam nele. */
  #snapRulers(idents: readonly string[]): void {
    const { scene } = this.#state;
    const moves: [string, Point][] = [];
    for (const id of idents) {
      const item = scene.byIdent.get(id);
      const d = item?.kind === 'component' && isRuler(item) ? rulerSnap(scene.components, item) : undefined;
      if (d) moves.push([id, d]);
    }
    if (moves.length) this.apply('Encaixar régua', (p) => moves.forEach(([id, d]) => commands.moveObjects(p, [id], d.x, d.y)));
  }

  /**
   * Rótulos de acionamento (10.3), do diálogo da régua ou do cilindro: as
   * seis marcas (rótulo, início e fim em mm). Sem régua encaixada, o
   * cilindro recebe uma nova sobre ele, na mesma pose.
   */
  setRulerMarks(target: string, marks: readonly RulerMark[]): void {
    const { scene, page } = this.#state;
    const item = scene.components.get(target);
    if (!item) return;
    let ruler = isRuler(item) ? target : [...scene.rulers].find(([, r]) => r.cylinder === target)?.[0];
    let created: ComponentObject | undefined;
    if (!ruler) {
      if (!marks.some((m) => m.text.trim())) return;
      ruler = nextIdent(page.objects, OBJECT_PREFIX);
      created = createComponent(DISTANCE_RULE, { ident: ruler });
      Object.assign(created, rulerPlacement(this.#newSymbol(DISTANCE_RULE), item));
      created.dki = { designation: { value: nextAutoDesignation(page.objects), auto: true } };
    }
    const id = ruler;
    this.apply('Rótulos de acionamento', (p) => {
      if (created) commands.addObject(p, created);
      marks.forEach((m, i) => {
        commands.setParameter(p, id, `label${i + 1}`, m.text.trim());
        commands.setConst(p, id, `x${i + 1}1`, cleanNumber(m.start), 'mm');
        commands.setConst(p, id, `x${i + 1}2`, cleanNumber(m.end), 'mm');
      });
    });
  }

  /** Setas (5.1, 10.6): um passo da grade para o rótulo escolhido ou para a seleção. */
  nudge(dx: number, dy: number): void {
    const f = this.#state.linkFocus;
    if (f) this.moveLink(f, dx * this.grid, dy * this.grid);
    else this.moveSelection(dx * this.grid, dy * this.grid);
  }

  /**
   * Diálogo do rótulo (10.6) e aba de rótulos (5.12): texto, moldura
   * (ausente = a da exibição), posição automática e vínculo ao principal
   * ("ident.conector"). Vincular a um principal sem rótulo dá a ele o rótulo
   * deste conector; o secundário passa a seguir o principal.
   */
  applyLinkLabels(changes: readonly (ConnectorRef & LinkLabelChange)[], label = 'Rótulo'): void {
    const page = this.#state.page;
    const todo = changes.filter((c) => this.#state.scene.components.get(c.ident)?.connectors.some((k) => k.key === c.key));
    if (!todo.length) return;
    this.apply(label, (p) => {
      for (const c of todo) {
        const text = c.label?.trim().slice(0, LABEL_MAX);
        const props: commands.ConnectorProps = {};
        if (c.label !== undefined) props.label = text || undefined;
        if ('frame' in c) props.labelFrame = c.frame;
        if (c.automatic) Object.assign(props, { labelDx: undefined, labelDy: undefined });
        if ('link' in c) props.labelLink = c.link || undefined;
        commands.setConnectorProperties(p, c.ident, c.key, props);
        const main = c.link ? linkedMain(page.objects, c.link) : undefined;
        const at = c.link ? parseLabelLink(c.link) : undefined;
        if (main && at && !main.binding?.label?.trim() && text) commands.setConnectorProperties(p, at.ident, at.key, { label: text });
      }
    });
  }

  setOverlay(overlay: Overlay): void {
    this.#set({ overlay });
  }

  setCursor(cursor: Cursor): void {
    if (cursor !== this.#state.cursor) this.#set({ cursor });
  }

  setView(view: View, remember = false): void {
    if (remember) this.#remember();
    this.#set({ view });
  }

  setTool(tool: Tool): void {
    this.#tool = tool;
  }

  done(): void {
    this.#tool = this.#idle;
  }

  /** Ferramenta em repouso: a seleção na edição, a de simulação durante a simulação. */
  get #idle(): Tool {
    return this.#simulation ?? this.#select;
  }

  /** Uma ferramenta além da de repouso está em curso (inserir instrumento, arrastar ponta, deslocar a vista). */
  get busy(): boolean {
    return this.#tool !== this.#idle;
  }

  get simulating(): boolean {
    return this.#simulation !== undefined;
  }

  /**
   * Entra ou sai do modo de simulação (8.1): sem ferramentas de edição, sem
   * seleção (as linhas mostram o estado, 8.7); o deslocamento com o botão do
   * meio e o zoom continuam.
   */
  setSimulating(on: boolean): void {
    if (on === this.simulating) return;
    this.#tool.cancel();
    this.#simulation = on ? new SimulationTool(this, (screen) => this.simulationTarget(screen) !== undefined) : undefined;
    this.#tool = this.#idle;
    this.#set({ selection: new Set(), overlay: {}, insert: undefined, poseMode: undefined, cursor: 'default' });
  }

  movePreview(dx: number, dy: number): Pick<Overlay, 'lines' | 'followers'> {
    const { scene, selection } = this.#state;
    const plan = planMove(scene, selection, dx, dy, this.grid);
    const followers = new Set(withLinkedTexts(scene, selection).filter((id) => !selection.has(id)));
    return { ...(plan.empty ? {} : { lines: previewOf(scene, plan).lines }), ...(followers.size ? { followers } : {}) };
  }

  segmentPlan(line: LineItem, index: number, d: number, chain: boolean): LinePlan {
    return planSegmentMove(this.#state.scene, line, index, d, chain);
  }

  commit(label: string, plan: LinePlan): void {
    const layer = this.#newLayer();
    if (layer) plan.layer = layer;
    if (!plan.empty) this.apply(label, (p) => plan.apply(p));
  }

  // ── Edição ──────────────────────────────────────────────────────────

  /**
   * Circuito protegido (11.2, "proibir alteração do circuito", gravado com a
   * página): nenhuma edição nem desfazer; só mudam as configurações de falha e
   * os instrumentos virtuais, que medem sem alterar o circuito (11.3).
   */
  get locked(): boolean {
    return this.history.current.failureSettings?.locked === true;
  }

  /** Aplica uma edição desfazível ao documento; recusada com o circuito protegido. */
  apply(label: string, recipe: Recipe<CircuitPage>): void {
    if (this.locked) return;
    // Os secundários vinculados seguem o principal na mesma entrada (5.12).
    this.history.apply(label, (p) => {
      recipe(p);
      syncLinkedLabels(p);
    });
  }

  /**
   * Junta as edições feitas em `run` numa só entrada de desfazer (por exemplo
   * as abas de um diálogo com vários tipos de objeto, 5.12); cada edição vê o
   * resultado das anteriores.
   */
  batch(label: string, run: () => void): void {
    this.history.group(label, run);
  }

  /** Configurações de falha e opções delas (11.2): valem também com o circuito protegido. */
  applyFailures(label: string, recipe: Recipe<CircuitPage>): void {
    this.history.apply(label, recipe);
  }

  /** Instrumentos virtuais (9.2): valem também com o circuito protegido (11.3, medir). */
  #applyInstrument(label: string, recipe: Recipe<CircuitPage>): void {
    this.history.apply(label, recipe);
  }

  /** Desfaz (5.15); os objetos que voltaram ou mudaram ficam selecionados. */
  undo(): boolean {
    return !this.locked && this.#travel(() => this.history.undo());
  }

  redo(): boolean {
    return !this.locked && this.#travel(() => this.history.redo());
  }

  /** Componente novo centrado no ponto da janela, com o canto na grade e já selecionado (4.3, 3.6). */
  insert(classId: string, screen: Point): string {
    if (classId === DIAGRAM_CLASS) return this.#insertDiagram(screen);
    // Borne sobre uma linha elétrica e interrupção na ponta de uma linha (6.4, 6.6).
    const p = this.toPage(screen);
    const at = { x: snap(p.x, this.grid), y: snap(p.y, this.grid) };
    const cad = classId === TERMINAL ? this.insertTerminal(p) : classId === INTERRUPTION ? this.insertInterruption(at) : undefined;
    if (cad) {
      this.#set({ insert: undefined });
      return cad;
    }
    const page = this.#state.page;
    const ident = nextIdent(page.objects, OBJECT_PREFIX);
    const c = createComponent(classId, { ident });
    Object.assign(c, this.#dropPlace(classId, screen));
    c.dki = { designation: { value: nextAutoDesignation(page.objects), auto: true } };
    if (classId === STEP) {
      const name = c.parameters.find((p) => p.ident === 'name');
      if (name) name.value = nextStepName(this.#state.scene);
      else c.parameters.push({ ident: 'name', value: nextStepName(this.#state.scene) });
    }
    this.history.group('Inserir', () => {
      this.apply('Inserir', (p) => commands.addObject(p, this.#layered(c)));
      this.#snapRulers([ident]);
      this.#autoConnect([ident]);
    });
    this.#set({ insert: undefined });
    this.setSelection([ident]);
    return ident;
  }

  /**
   * Insere da biblioteca (4.3): a classe nova, ou cópias dos objetos do
   * símbolo com o centro deles no ponto da janela, deslocadas em passos da
   * grade. Devolve os idents novos, já selecionados.
   */
  insertSource(src: string | InsertSource, screen: Point): string[] {
    const s = insertSourceOf(src);
    if ('classId' in s) return [this.insert(s.classId, screen)];
    const scene = this.#sourceScene(s.objects);
    if (!scene.bounds) return [];
    const { dx, dy } = this.#sourceOffset(scene, screen);
    this.paste(s.objects, dx, dy, 'Inserir');
    this.#set({ insert: undefined });
    return [...this.#state.selection];
  }

  /** Prévia do símbolo arrastado da biblioteca ou preso ao cursor; sem fonte, apaga a prévia. */
  previewInsert(src: string | InsertSource | undefined, screen?: Point): void {
    const s = src === undefined ? undefined : insertSourceOf(src);
    if (!s || !screen || ('classId' in s && s.classId === DIAGRAM_CLASS)) {
      if (this.#state.insert) this.#set({ insert: undefined });
      return;
    }
    if ('objects' in s) {
      const scene = this.#sourceScene(s.objects);
      if (!scene.bounds) return;
      this.#set({ insert: { kind: 'objects', objects: s.objects, scene, ...this.#sourceOffset(scene, screen) } });
      return;
    }
    const { classId } = s;
    const symbol = this.#insertSymbol(classId);
    const insert: InsertPreview = { kind: 'class', classId, symbol, matrix: placementMatrix(symbol, this.#dropPlace(classId, screen, symbol)) };
    this.#set({ insert });
  }

  /** Prende o símbolo ao cursor (Localizar símbolo, 4.3): o próximo clique esquerdo o posiciona. */
  startPlacing(src: string | InsertSource): void {
    this.#abort();
    this.#tool = new PlaceTool(this, insertSourceOf(src));
  }

  /** Excluir (5.1, 5.3, 5.5): as derivações que perdem linhas ficam arrumadas. */
  deleteSelection(): void {
    const { scene, selection } = this.#state;
    if (selection.size) this.commit('Excluir', planDelete(scene, withLinkedTexts(scene, selection)));
  }

  selectAll(): void {
    const scene = this.#state.scene;
    this.setSelection(scene.items.filter((i) => !scene.frozen.has(i.ident)).map((i) => i.ident));
  }

  /** Move a seleção; as linhas presas acompanham (5.1). */
  moveSelection(dx: number, dy: number): void {
    const idents = withLinkedTexts(this.#state.scene, this.#state.selection);
    if (!idents.length || (!dx && !dy)) return;
    const plan = planMove(this.#state.scene, idents, dx, dy, this.grid);
    this.history.group('Mover', () => {
      this.apply('Mover', (p) => {
        commands.moveObjects(p, idents, dx, dy);
        plan.apply(p);
      });
      this.#snapRulers(idents);
      this.#autoConnect(idents);
    });
  }

  /** Conexão automática dos símbolos soltos (5.4), na mesma entrada de desfazer. */
  #autoConnect(idents: readonly string[]): void {
    if (!this.autoConnect) return;
    const plan = planAutoConnect(this.#state.scene, idents, { directions: this.autoDirections, sameTypesOnly: this.sameTypesOnly });
    this.commit('Conexão automática', plan);
  }

  /** Shift+arrasto (5.1): cópias deslocadas da seleção. */
  copySelection(dx: number, dy: number): void {
    this.paste(this.copied(), dx, dy, 'Copiar');
  }

  /**
   * Objetos selecionados, como ficam na área de transferência, com as
   * ligações que têm as duas pontas entre eles e as linhas com modelo delas.
   */
  copied(): CircuitObject[] {
    return this.copiedOf(this.#state.selection);
  }

  /** Como `copied`, para os objetos dados (Salvar como biblioteca de símbolos, 4.3). */
  copiedOf(idents: Iterable<string>): CircuitObject[] {
    const { page, scene } = this.#state;
    const out: CircuitObject[] = [];
    const chosen = new Set<string>();
    for (const id of withLinkedTexts(scene, idents)) {
      const item = scene.byIdent.get(id);
      const o = findObject(page.objects, id);
      if (!item || !o || item.kind === 'line') continue;
      out.push(o);
      for (const x of withDescendants(item)) chosen.add(x);
    }
    for (const item of scene.items) {
      if (item.kind !== 'line' || !item.ends.every((e) => chosen.has(objectOf(e)))) continue;
      out.push(item.object);
      const model = item.object.lineRef ? findObject(page.objects, item.object.lineRef) : undefined;
      if (model) out.push(model);
    }
    return out;
  }

  /** Cola cópias com idents e identificações novas, deslocadas, e as seleciona (5.1, 3.6). */
  paste(objects: readonly CircuitObject[], dx: number, dy: number, label = 'Colar'): void {
    if (objects.length === 0) return;
    const page = this.#state.page;
    const names = renameAll(objects, page);
    let auto = Number(nextAutoDesignation(page.objects).slice(1));
    const layer = this.keepLayerOnPaste ? undefined : this.#newLayer();
    const copies = objects.map((o) => cloneObject(o, names, () => `?${auto++}`, dx, dy)).map((c): CircuitObject => (this.keepLayerOnPaste || c.kind === 'junction' || c.kind === 'line' || c.kind === 'raw' ? c : this.#onLayer(c, layer)));
    this.history.group(label, () => {
      this.apply(label, (p) => copies.forEach((c) => commands.addObject(p, c)));
      this.#snapRulers(copies.map((c) => identOf(c)).filter((id): id is string => id !== undefined));
    });
    this.setSelection(copies.map((c) => identOf(c)).filter((id): id is string => id !== undefined));
  }

  /**
   * Propriedades de componentes (5.12) numa edição só. Identificação vazia
   * recebe uma automática nova (3.6). Exibir a identificação cria uma caixa
   * de texto ligada à direita do componente; deixar de exibir apaga a caixa.
   */
  applyComponentProperties(idents: readonly string[], changes: ComponentChanges): void {
    if (!idents.length || !hasChanges(changes)) return;
    const { page, scene } = this.#state;
    const c = changes.designation === '' ? { ...changes, designation: nextAutoDesignation(page.objects) } : changes;
    const texts: TextBoxObject[] = [];
    const hidden: { component: string; text: string }[] = [];
    const dropped: string[] = [];
    let n = Number(nextIdent(page.objects, OBJECT_PREFIX).slice(OBJECT_PREFIX.length));
    for (const id of c.designationShown === undefined ? [] : idents) {
      const o = findObject(page.objects, id);
      if (!isDocumented(o) || designationShown(page, o) === c.designationShown) continue;
      if (!c.designationShown) {
        hidden.push({ component: id, text: o.dki?.designation?.displayRef as string });
        continue;
      }
      const b = (scene.components.get(id) ?? scene.byIdent.get(id))?.bounds;
      if (!b) continue;
      const x1 = snap(b.x + b.w + this.grid, this.grid);
      const shown = c.designation ?? o.dki?.designation?.value ?? '';
      texts.push(createTextBox(`${OBJECT_PREFIX}${n++}`, x1, snap(b.y, this.grid), 'Designation', { style: this.#roleStyle(o.kind === 'component' && o.objectRef === TERMINAL ? 'terminal' : o.kind === 'component' && o.objectRef === CABLE ? 'cable' : 'designation', DESIGNATION_STYLE), link: id, shown, ...(this.#measure ? { measure: this.#measure } : {}) }));
    }
    // Posição do par das interrupções (6.4): texto ligado embaixo, com a opção do diálogo.
    for (const id of idents) {
      const o = findObject(page.objects, id);
      if (o?.kind !== 'component' || o.objectRef !== INTERRUPTION) continue;
      const want = (c.params?.get('showPair')?.value ?? o.parameters.find((p) => p.ident === 'showPair')?.value ?? 'true') === 'true';
      const existing = this.#pairText(id);
      const b = scene.components.get(id)?.bounds;
      if (want && !existing && b) texts.push(createTextBox(`${OBJECT_PREFIX}${n++}`, snap(b.x, this.grid), snap(b.y + b.h + this.grid, this.grid), XREF_TARGET, { style: this.#roleStyle('crossRef', DEFAULT_TEXT_STYLE), link: id, shown: '/0.0', ...(this.#measure ? { measure: this.#measure } : {}) }));
      else if (!want && existing) dropped.push(existing);
    }
    const posed = c.rotation === undefined && c.scaleX === undefined && c.scaleY === undefined ? undefined : this.#poseRecipe(this.#posesFor(idents, c));
    const base: Recipe<CircuitPage> = (p) => {
      posed?.(p);
      writeComponentChanges(p, idents, c);
      for (const t of texts) {
        commands.addObject(p, t);
        if (readText(t).text === 'Designation') commands.setDisplayRef(p, t.linkRefs as string, t.ident);
      }
      if (dropped.length) commands.removeObjects(p, dropped);
      if (hidden.length) commands.removeObjects(p, hidden.map((h) => h.text));
      for (const h of hidden) commands.setDisplayRef(p, h.component, undefined);
    };
    const fix = this.#symbolFix(idents, base);
    this.apply('Propriedades', (p) => {
      base(p);
      fix?.(p);
    });
  }

  /**
   * Depois de mudar parâmetros ou configuração (5.7, 5.12), o símbolo pode
   * mudar: o tamanho gravado acompanha, linhas em conectores que sumiram são
   * excluídas e as presas aos que mudaram de lugar são traçadas de novo.
   */
  #symbolFix(idents: readonly string[], base: Recipe<CircuitPage>): Recipe<CircuitPage> | undefined {
    const scene = this.#state.scene;
    const next = this.#scenes.build(produce(this.#state.page, base));
    const gone = new Set<string>();
    const moved: ComponentItem[] = [];
    const sizes = new Map<string, { width: number; height: number }>();
    for (const id of idents) {
      const before = scene.components.get(id);
      const after = next.components.get(id);
      if (!before || !after) continue;
      if (after.bounds.w !== before.object.width || after.bounds.h !== before.object.height) sizes.set(id, { width: after.bounds.w, height: after.bounds.h });
      const at = new Map(after.connectors.filter((k) => k.wired).map((k) => [k.key, k.at]));
      let shifted = false;
      for (const k of before.connectors) {
        if (!k.wired) continue;
        const now = at.get(k.key);
        if (!now) for (const l of scene.attached.get(`${id}.${k.key}`) ?? []) gone.add(l);
        else if (now.x !== k.at.x || now.y !== k.at.y) shifted = true;
      }
      if (shifted) moved.push(after);
    }
    if (!gone.size && !moved.length && !sizes.size) return undefined;
    const removal = gone.size ? planDelete(scene, gone) : undefined;
    const plan = this.#reroute(moved);
    return (p) => {
      for (const [id, size] of sizes) commands.setPlacement(p, id, size);
      removal?.apply(p);
      plan.apply(p);
    };
  }

  /** Agrupa (Ctrl+G) ou cria objeto macro (Ctrl+M) com os objetos selecionados da raiz (5.9). */
  groupSelection(macro = false): string | undefined {
    const { scene, selection, page } = this.#state;
    const items = [...selection].map((id) => scene.byIdent.get(id)).filter((i): i is PlacedItem => i?.kind === 'component' || i?.kind === 'group' || i?.kind === 'text');
    if (items.length < (macro ? 1 : 2)) return undefined;
    let b = items[0]?.bounds as Rect;
    for (const i of items) b = unionRect(b, i.bounds);
    const ident = nextIdent(page.objects, OBJECT_PREFIX);
    const doc = macro ? { macro: true, dki: { designation: { value: nextAutoDesignation(page.objects), auto: true } }, userData: [] } : {};
    this.apply(macro ? 'Criar objeto macro' : 'Agrupar', (p) =>
      commands.groupObjects(
        p,
        items.map((i) => i.ident),
        { ident, x1: b.x, y1: b.y, width: b.w, height: b.h, ...doc },
      ),
    );
    this.setSelection([ident]);
    return ident;
  }

  /** Desagrupa ou desfaz o objeto macro (Ctrl+U): só o nível de fora; o texto que exibe a identificação do macro sai junto. */
  ungroupSelection(): void {
    const { scene, selection } = this.#state;
    const groups = [...selection].map((id) => scene.byIdent.get(id)).filter((i): i is GroupItem => i?.kind === 'group');
    if (!groups.length) return;
    const texts = groups.map((g) => g.object.dki?.designation?.displayRef).filter((t): t is string => !!t && scene.byIdent.has(t));
    this.apply('Desagrupar', (p) => {
      for (const g of groups) commands.ungroup(p, g.ident);
      if (texts.length) commands.removeObjects(p, texts);
    });
    this.setSelection(groups.flatMap((g) => g.children.map((c) => c.ident)));
  }

  /** Objeto que o duplo clique edita (5.9, 5.12): o componente sob o ponto ou o objeto macro de fora que o contém. */
  propertiesTarget(screen: Point): string | undefined {
    const ident = this.componentAt(screen);
    if (!ident) return undefined;
    const path = (objects: readonly CircuitObject[]): GroupObject[] | undefined => {
      for (const o of objects) {
        if (o.kind !== 'group') {
          if (identOf(o) === ident) return [];
          continue;
        }
        const p = path(o.children);
        if (p) return [o, ...p];
      }
      return undefined;
    };
    return path(this.#state.page.objects)?.find((g) => g.macro || g.crossRef)?.ident ?? ident;
  }

  /** Gira cada objeto selecionado em torno do próprio eixo (5.8); positivo é horário. */
  rotateSelection(degrees: number): void {
    this.#turnSelection(
      'Girar',
      (c) => turnAxis(c, this.grid),
      (o) => ({ ...poseOf(o), rotation: normalAngle((o.rotation ?? 0) + degrees) }),
      (p, g) => {
        const v = applyMatrix(rotate(degrees), { x: p.x - g.x, y: p.y - g.y });
        return { x: g.x + v.x, y: g.y + v.y };
      },
    );
  }

  /** Espelha cada componente selecionado (5.8): `h` troca esquerda e direita, `v` cima e baixo. Textos não espelham. */
  mirrorSelection(axis: 'h' | 'v'): void {
    this.#turnSelection(
      'Espelhar',
      (c) => (axis === 'h' ? { x: mirrorAxis(c.x, this.grid), y: c.y } : { x: c.x, y: mirrorAxis(c.y, this.grid) }),
      (o, text) => (text ? poseOf(o) : mirrored(o, axis)),
      (p, g) => (axis === 'h' ? { x: 2 * g.x - p.x, y: p.y } : { x: p.x, y: 2 * g.y - p.y }),
    );
  }

  /**
   * Gira ou espelha a seleção (5.8): cada objeto em torno do próprio eixo; os
   * de dentro de um grupo selecionado também em torno do eixo comum do grupo,
   * `axisOf` do centro dele, escolhido para que a grade continue na grade e
   * quatro giros de 90° ou dois espelhamentos voltem exatamente ao início.
   */
  #turnSelection(label: string, axisOf: (c: Point) => Point, pose: (o: Pose, text: boolean) => Required<Pose>, move: (p: Point, axis: Point) => Point): void {
    const poses = new Map<string, Required<Pose>>();
    const shifts = new Map<string, Point>();
    const groups: string[] = [];
    const visit = (item: SceneItem, axis?: Point) => {
      if (item.kind === 'group') {
        groups.push(item.ident);
        const g = axis ?? axisOf({ x: item.bounds.x + item.bounds.w / 2, y: item.bounds.y + item.bounds.h / 2 });
        for (const child of item.children) visit(child, g);
        return;
      }
      if (item.kind !== 'component' && item.kind !== 'text') return;
      const text = item.kind === 'text';
      poses.set(item.ident, pose(item.object, text));
      if (!axis) return;
      const p = pivotOnPage(text ? item.size : item.symbol, item.object, this.grid);
      const to = move(p, axis);
      const step = (v: number) => (text ? v : snap(v, this.grid));
      const shift = { x: step(to.x - p.x), y: step(to.y - p.y) };
      if (shift.x || shift.y) shifts.set(item.ident, shift);
    };
    for (const id of this.#state.selection) {
      const item = this.#state.scene.byIdent.get(id);
      if (item) visit(item);
    }
    const recipe = this.#poseRecipe(poses, shifts);
    if (!recipe) return;
    this.apply(label, (p) => {
      recipe(p);
      if (!groups.length) return;
      // O retângulo gravado dos grupos acompanha os de dentro.
      const next = this.#scenes.build(current(p) as CircuitPage);
      for (const g of groups) {
        const b = placedIn(next.items, g)?.bounds;
        if (b) commands.setPlacement(p, g, { x1: b.x, y1: b.y, width: b.w, height: b.h });
      }
    });
  }

  /** Poses dos componentes com a rotação e as escalas pedidas no diálogo (o resto como está). */
  #posesFor(idents: readonly string[], c: Pick<ComponentChanges, 'rotation' | 'scaleX' | 'scaleY'>): Map<string, Required<Pose>> {
    const out = new Map<string, Required<Pose>>();
    for (const id of idents) {
      const o = this.#state.scene.components.get(id)?.object;
      if (!o) continue;
      const now = poseOf(o);
      out.set(id, { rotation: c.rotation === undefined ? now.rotation : normalAngle(c.rotation), scaleX: c.scaleX ?? now.scaleX, scaleY: c.scaleY ?? now.scaleY });
    }
    return out;
  }

  /**
   * Posição de cada objeto na pose nova, girando em torno do eixo dele (D87),
   * mais o deslocamento `shifts` (eixo comum de um grupo).
   */
  #placements(poses: ReadonlyMap<string, Pose>, shifts?: ReadonlyMap<string, Point>): Map<string, Placement> {
    const out = new Map<string, Placement>();
    for (const [ident, pose] of poses) {
      const item = placedIn(this.#state.scene.items, ident);
      if (item?.kind !== 'component' && item?.kind !== 'text') continue;
      const p = poseOf(pose);
      const before = poseOf(item.object);
      const shift = shifts?.get(ident);
      const turned = p.rotation !== before.rotation || p.scaleX !== before.scaleX || p.scaleY !== before.scaleY;
      if (!turned && !shift) continue;
      const o = item.object;
      const at = turned ? reorient(item.kind === 'text' ? item.size : item.symbol, o, p, this.grid) : { x1: o.x1, y1: o.y1, width: o.width, height: o.height };
      out.set(ident, { ...at, ...(shift ? { x1: at.x1 + shift.x, y1: at.y1 + shift.y } : {}), ...p });
    }
    // A régua encaixada acompanha o cilindro na pose nova (10.3).
    const { components, rulers } = this.#state.scene;
    for (const [ruler, r] of rulers) {
      const at = r.cylinder ? out.get(r.cylinder) : undefined;
      const cylinder = r.cylinder ? components.get(r.cylinder) : undefined;
      const item = components.get(ruler);
      if (!at || !cylinder || !item) continue;
      const place = rulerPlacement(item.symbol, this.#scenes.item({ ...cylinder.object, ...at }) as ComponentItem);
      out.set(ruler, { x1: place.x1, y1: place.y1, width: place.width, height: place.height, ...poseOf(place) });
    }
    return out;
  }

  /** Objetos nas poses novas, para a prévia dos modos de rotação e de escala (5.8), com as linhas presas refeitas. */
  posePreview(poses: ReadonlyMap<string, Pose>): Pick<Overlay, 'replaced' | 'lines'> {
    const replaced = new Map<string, PlacedItem>();
    for (const [ident, placement] of this.#placements(poses)) {
      const o = (this.#state.scene.byIdent.get(ident) ?? this.#state.scene.components.get(ident))?.object;
      const item = o && (o.kind === 'component' || o.kind === 'text-box') ? this.#scenes.item({ ...o, ...placement }) : undefined;
      if (item) replaced.set(ident, item);
    }
    if (!replaced.size) return {};
    const plan = this.#reroute([...replaced.values()].filter((i): i is ComponentItem => i.kind === 'component'));
    return { replaced, ...(plan.empty ? {} : { lines: previewOf(this.#state.scene, plan).lines }) };
  }

  /** Grava poses novas (girar, espelhar, escalar, 5.8); as linhas presas são traçadas de novo. */
  setPoses(label: string, poses: ReadonlyMap<string, Pose>): void {
    const recipe = this.#poseRecipe(poses);
    if (recipe) this.apply(label, recipe);
  }

  /** Receita das poses novas, com as linhas presas traçadas de novo; nenhuma mudança, undefined. */
  #poseRecipe(poses: ReadonlyMap<string, Pose>, shifts?: ReadonlyMap<string, Point>): Recipe<CircuitPage> | undefined {
    const changes = this.#placements(poses, shifts);
    if (!changes.size) return undefined;
    const moved = [...changes].map(([ident, placement]) => {
      const item = this.#state.scene.byIdent.get(ident) ?? this.#state.scene.components.get(ident);
      return item?.kind === 'component' ? (this.#scenes.item({ ...item.object, ...placement }) as ComponentItem) : undefined;
    });
    const plan = this.#reroute(moved.filter((i): i is ComponentItem => i !== undefined));
    return (p) => {
      for (const [ident, placement] of changes) commands.setPlacement(p, ident, placement);
      plan.apply(p);
    };
  }

  /**
   * Alinha os objetos selecionados (5.8) pela borda ou pelo centro do
   * conjunto. Componentes e grupos andam em passos da grade, para os
   * conectores continuarem nela; textos andam livres.
   */
  alignSelection(mode: AlignMode): void {
    const { scene, selection } = this.#state;
    const items = [...selection].map((id) => scene.byIdent.get(id)).filter((i): i is PlacedItem => i?.kind === 'component' || i?.kind === 'group' || i?.kind === 'text');
    if (items.length < 2) return;
    let all = items[0]?.bounds as Rect;
    for (const i of items) all = unionRect(all, i.bounds);
    const moves: { ident: string; dx: number; dy: number }[] = [];
    for (const i of items) {
      const b = i.bounds;
      const free = i.kind === 'text';
      const step = (v: number) => (free ? v : snap(v, this.grid));
      const dx = mode === 'left' ? all.x - b.x : mode === 'right' ? all.x + all.w - b.x - b.w : mode === 'centerH' ? all.x + all.w / 2 - b.x - b.w / 2 : 0;
      const dy = mode === 'top' ? all.y - b.y : mode === 'bottom' ? all.y + all.h - b.y - b.h : mode === 'centerV' ? all.y + all.h / 2 - b.y - b.h / 2 : 0;
      if (step(dx) || step(dy)) moves.push({ ident: i.ident, dx: step(dx), dy: step(dy) });
    }
    if (!moves.length) return;
    this.apply('Alinhar', (p) => {
      for (const m of moves) {
        const now = this.#scenes.build(current(p) as CircuitPage);
        const idents = withLinkedTexts(now, [m.ident]);
        const plan = planMove(now, idents, m.dx, m.dy, this.grid);
        commands.moveObjects(p, idents, m.dx, m.dy);
        plan.apply(p);
      }
    });
  }

  /** Linha nova de `from` a `to` (5.2), com as derivações em T necessárias (5.3). */
  addWire(from: WireEnd, to: WireEnd, path: readonly Point[]): void {
    const page = this.#state.page;
    let n = Number(nextIdent(page.objects, JUNCTION_PREFIX).slice(JUNCTION_PREFIX.length));
    const domain = typeOf(from) ?? typeOf(to);
    this.commit('Ligar', planWire(from, to, path, domain, () => `${JUNCTION_PREFIX}${n++}`));
  }

  /** Liga dois conectores (`ident.conector`) por uma linha roteada; montagem por código (7.4). */
  connectEnds(a: string, b: string): boolean {
    const from = this.#state.scene.ends.get(a);
    const to = this.#state.scene.ends.get(b);
    if (!from || !to) return false;
    const start: WireEnd = { kind: 'end', end: from };
    const target: WireEnd = { kind: 'end', end: to };
    this.addWire(start, target, wirePath(this, [from.at], start, target));
    return true;
  }

  /** Definir conector (5.3): derivação num ponto de linha ou conector livre; fica selecionado. */
  placeJunction(at: Point): void {
    const { scene, page, view } = this.#state;
    const ident = nextIdent(page.objects, JUNCTION_PREFIX);
    const plan = new LinePlan();
    const hit = lineAt(scene, at, HIT_PX / view.zoom);
    if (hit) {
      const pts = hit.item.points;
      const p = snapOnSegment(at, pts[hit.index] as Point, pts[hit.index + 1] as Point, this.grid);
      if (same(p, pts[0] as Point) || same(p, pts[pts.length - 1] as Point)) return;
      plan.junctions.push({ ident, at: p, ...(hit.item.type ? { domain: hit.item.type } : {}) });
      splitLine(plan, hit.item, hit.index, p, ident);
    } else {
      plan.junctions.push({ ident, at: { x: snap(at.x, this.grid), y: snap(at.y, this.grid) } });
    }
    this.commit('Definir conector', plan);
    this.setSelection([ident]);
  }

  /** Comando Definir conector: o próximo clique põe a derivação. */
  startSetConnector(): void {
    this.#abort();
    this.#tool = new JunctionTool(this);
  }

  // ── CAD elétrico (6.4, 6.6) ─────────────────────────────────────────

  /**
   * Borne numa linha elétrica (6.6): corta a linha e fica entre os pedaços,
   * com a identificação à mostra. Devolve o ident, ou undefined se não há
   * linha elétrica no ponto ou o trecho não comporta o borne.
   */
  insertTerminal(at: Point, params: Readonly<Record<string, string>> = {}, designation?: string): string | undefined {
    const { scene, page, view } = this.#state;
    const hit = lineAt(scene, at, HIT_PX / view.zoom, (l) => !!l.type && l.type !== 'electric');
    if (!hit) return undefined;
    const p = snapOnSegment(at, hit.item.points[hit.index] as Point, hit.item.points[hit.index + 1] as Point, this.grid);
    const place = terminalPlace(hit.item, hit.index, p);
    if (!place) return undefined;
    const ident = nextIdent(page.objects, OBJECT_PREFIX);
    const c = createComponent(TERMINAL, { ident });
    Object.assign(c, place);
    setParams(c, params);
    c.dki = { designation: { value: designation ?? nextAutoDesignation(page.objects), auto: designation === undefined } };
    this.history.group('Inserir borne', () => {
      this.apply('Inserir borne', (pg) => commands.addObject(pg, this.#layered(c)));
      const item = this.itemOf(ident) as ComponentItem;
      const line = this.#state.scene.byIdent.get(hit.item.ident) as LineItem;
      this.commit('Inserir borne', splitForTerminal(line, hit.index, item.connectors.map((k) => ({ key: `${ident}.${k.key}`, at: k.at }))));
      this.applyComponentProperties([ident], { designationShown: true });
    });
    this.setSelection([ident]);
    return ident;
  }

  /**
   * Interrupção ou potencial (6.4): o conector fica no ponto. Sobre a ponta
   * livre de uma linha, liga a ela e aponta para onde a linha seguia.
   */
  insertInterruption(at: Point, params: Readonly<Record<string, string>> = {}, designation?: string): string {
    const { page } = this.#state;
    const free = this.#freeLineEnd(at);
    const rotation = free ? continuation(free.end, free.before) : 0;
    const half = 1.5 * M;
    const offset = [
      { x: -half, y: 0 },
      { x: 0, y: -half },
      { x: half, y: 0 },
      { x: 0, y: half },
    ][rotation / 90] as Point;
    const pin = free?.end ?? at;
    const [w, h] = rotation % 180 === 0 ? [3 * M, 2 * M] : [2 * M, 3 * M];
    const ident = nextIdent(page.objects, OBJECT_PREFIX);
    const c = createComponent(INTERRUPTION, { ident, x1: pin.x - offset.x - w / 2, y1: pin.y - offset.y - h / 2, width: w, height: h });
    if (rotation) c.rotation = rotation;
    setParams(c, params);
    c.dki = { designation: { value: designation ?? nextAutoDesignation(page.objects), auto: designation === undefined } };
    this.history.group('Inserir interrupção', () => {
      this.apply('Inserir interrupção', (pg) => commands.addObject(pg, this.#layered(c)));
      if (free) {
        const plan = new LinePlan();
        const l = free.line;
        plan.remove.add(l.ident).add(free.junction);
        const key = `${ident}.A`;
        plan.add.push({ con1: free.index === 0 ? key : l.ends[0], con2: free.index === 0 ? l.ends[1] : key, points: [...l.points], keep: styleOf(l.object) });
        this.commit('Inserir interrupção', plan);
      }
      this.applyComponentProperties([ident], { designationShown: true });
    });
    this.setSelection([ident]);
    return ident;
  }

  /**
   * Cliques em série (6.4, 6.6): cada clique pede a `next` o que inserir; ela
   * devolve se inseriu. Esc encerra; sem `sticky`, termina no primeiro.
   */
  startClicks(next: (at: Point) => boolean, opts: ClickOptions = {}): void {
    this.#abort();
    this.#tool = new ClickTool(this, (at) => next(at), opts);
  }

  /**
   * Linhas de condução (6.5) e de potencial (6.6): `a` e `b` são as pontas
   * da primeira (presa ao eixo maior); as paralelas seguem abaixo ou à
   * direita. Cada ponta é uma derivação do tipo, ou uma interrupção com a
   * identificação da linha (`names[i]`, a mesma nas duas pontas: renomear
   * uma oferece renomear a outra, que está ligada a ela). Devolve as linhas.
   */
  drawConductionLines(a: Point, b: Point, opts: ConductionOptions): string[] {
    const g = this.grid;
    const p = { x: snap(a.x, g), y: snap(a.y, g) };
    const q = orthoEnd(p, { x: snap(b.x, g), y: snap(b.y, g) });
    if (p.x === q.x && p.y === q.y) return [];
    const spans = parallels(p, q, opts.count ?? 1, opts.spacing ?? 4 * M);
    const { page } = this.#state;
    let n = Number(nextIdent(page.objects, JUNCTION_PREFIX).slice(JUNCTION_PREFIX.length));
    const plan = new LinePlan();
    for (const [s, e] of spans) {
      const [j1, j2] = [`${JUNCTION_PREFIX}${n++}`, `${JUNCTION_PREFIX}${n++}`];
      plan.junctions.push({ ident: j1, at: s, domain: opts.type }, { ident: j2, at: e, domain: opts.type });
      plan.add.push({ con1: junctionEnd(j1), con2: junctionEnd(j2), points: [s, e] });
    }
    const before = new Set(this.#state.scene.items.filter((i) => i.kind === 'line').map((i) => i.ident));
    this.history.group(opts.label ?? 'Linha de condução', () => {
      this.commit(opts.label ?? 'Linha de condução', plan);
      spans.forEach(([s, e], i) => {
        const name = opts.names?.[i];
        const params = { kind: opts.type, ...(opts.look ? { look: opts.look } : {}) };
        if (opts.start === 'interruption') this.insertInterruption(s, params, name);
        if (opts.end === 'interruption') this.insertInterruption(e, params, name);
      });
    });
    const made = this.#state.scene.items.filter((i) => i.kind === 'line' && !before.has(i.ident)).map((i) => i.ident);
    this.setSelection(made);
    return made;
  }

  /**
   * Símbolo de cabo ou chicote (6.6) de `a` a `b`: as linhas cruzadas
   * pertencem a ele. O chicote recebe a identificação padrão W.
   */
  insertCable(a: Point, b: Point, params: Readonly<Record<string, string>> = {}, designation?: string): string | undefined {
    const g = this.grid;
    const p = { x: snap(a.x, g), y: snap(a.y, g) };
    const q = { x: snap(b.x, g), y: snap(b.y, g) };
    if (p.x === q.x && p.y === q.y) return undefined;
    const { page } = this.#state;
    const ident = nextIdent(page.objects, OBJECT_PREFIX);
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const c = createComponent(CABLE, { ident, x1: Math.min(p.x, q.x), y1: Math.min(p.y, q.y), width: Math.max(Math.abs(dx), 1), height: Math.max(Math.abs(dy), 1) });
    setParams(c, { ...params, dx: String(dx), dy: String(dy) });
    const harness = params.harness === 'true';
    const name = designation ?? (harness ? nextDesignation(page.objects, 'W') : undefined);
    c.dki = { designation: { value: name ?? nextAutoDesignation(page.objects), auto: name === undefined } };
    this.history.group('Inserir cabo', () => {
      this.apply('Inserir cabo', (pg) => commands.addObject(pg, this.#layered(c)));
      this.applyComponentProperties([ident], { designationShown: true });
    });
    this.setSelection([ident]);
    return ident;
  }

  /** Dois cliques (ou arrasto) em qualquer direção para o cabo ou chicote (6.6); `done` recebe o símbolo novo. */
  startCable(params: Readonly<Record<string, string>>, designation?: string, done?: (ident: string) => void): void {
    this.#abort();
    this.#tool = new SpanTool(
      this,
      (a, b) => {
        const id = this.insertCable(a, b, params, designation);
        if (id) done?.(id);
      },
      { free: true },
    );
  }

  /** Linhas cruzadas pelo símbolo de cabo, em ordem ao longo do traço (6.6). */
  cableLines(ident: string): string[] {
    const c = this.#state.scene.components.get(ident);
    return c ? cableLines(this.#state.scene, c) : [];
  }

  /**
   * Ligação mecânica (10.5): os contatos passam a seguir o rótulo mecânico
   * do principal `main` e uma linha tracejada liga os símbolos (do primeiro
   * ao último, na direção em que estão espalhados). Devolve a linha.
   */
  createMechanicalLink(main: ConnectorRef, contacts: readonly string[]): string | undefined {
    const { scene, page } = this.#state;
    const owner = scene.components.get(main.ident);
    // O contato segue o principal pelo conector de rótulo do mesmo tipo (elétrico nos relés, mecânico nas chaves).
    const type = owner?.connectors.find((k) => k.key === main.key)?.type;
    const items = contacts.map((id) => scene.components.get(id)).filter((c): c is ComponentItem => !!c && c.ident !== main.ident && c.connectors.some((k) => k.type === type));
    if (!owner || !type || !items.length) return undefined;
    const link = `${main.ident}.${main.key}`;
    const changes = items.map((c) => ({ ident: c.ident, key: (c.connectors.find((k) => k.type === type) as PlacedConnector).key, link }));
    const centers = [owner, ...items].map((c) => ({ x: c.bounds.x + c.bounds.w / 2, y: c.bounds.y + c.bounds.h / 2 }));
    const xs = centers.map((p) => p.x);
    const ys = centers.map((p) => p.y);
    const horizontal = Math.max(...xs) - Math.min(...xs) >= Math.max(...ys) - Math.min(...ys);
    const sorted = [...centers].sort((a, b) => (horizontal ? a.x - b.x : a.y - b.y));
    const [a, b] = [sorted[0] as Point, sorted[sorted.length - 1] as Point];
    const ident = nextIdent(page.objects, OBJECT_PREFIX);
    const g = createGraphic(ident, { kind: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y, dash: 'dash' });
    g.userData = [{ name: MECHANICAL_LINK, value: [main.ident, ...items.map((c) => c.ident)].join(' ') }];
    this.history.group('Criar ligação mecânica', () => {
      this.applyLinkLabels(changes, 'Criar ligação mecânica');
      this.apply('Criar ligação mecânica', (p) => commands.addObject(p, this.#layered(g)));
    });
    this.setSelection([ident]);
    return ident;
  }

  /** Ocultar ligação mecânica (10.5): apaga as linhas tracejadas dos objetos; o vínculo lógico continua. */
  removeMechanicalLinks(idents: Iterable<string>): number {
    const lines = mechanicalLinksOf(this.#state.scene, new Set(idents));
    if (!lines.length) return 0;
    this.apply('Ocultar ligação mecânica', (p) => {
      for (const id of lines) commands.removeObjects(p, [id]);
    });
    return lines.length;
  }

  /** Alvos externo e interno do borne pela fiação da página (6.6). */
  terminalTargets(ident: string): { external: TerminalTarget[]; internal: TerminalTarget[] } {
    return terminalTargets(this.#state.scene, ident);
  }

  /** Pontes entre bornes da página (6.6). */
  terminalBridges(): BridgeInfo[] {
    return terminalBridges(this.#state.scene);
  }

  /** Marca as linhas como ponte entre bornes (6.6), ou desmarca (undefined). */
  setLineBridge(idents: readonly string[], bridge: TerminalBridge | undefined): void {
    this.apply(bridge ? 'Ponte entre bornes' : 'Remover ponte', (p) => {
      for (const id of idents) if (this.lineItem(id)) commands.setConnectBridge(p, id, bridge);
    });
  }

  /** Dois cliques, ou clique e arrasto, para linhas de condução e de potencial (6.5, 6.6). */
  startConductionLines(opts: ConductionOptions & { sticky?: boolean }): void {
    this.#abort();
    this.#tool = new SpanTool(this, (a, b) => void this.drawConductionLines(a, b, opts), { count: opts.count ?? 1, spacing: opts.spacing ?? 4 * M, ...(opts.sticky ? { sticky: true } : {}) });
  }

  /**
   * Referência cruzada (6.4) a partir da seleção: grupo com os objetos e dois
   * textos ligados a ele, o rótulo e o texto do alvo (posição do par, ou do
   * objeto apontado com `target` "fileId:ident"). Devolve o ident do grupo.
   */
  createCrossReference(label: string, opts: { target?: string; showTarget?: boolean } = {}): string | undefined {
    const { scene, selection, page } = this.#state;
    const items = [...selection].map((id) => scene.byIdent.get(id)).filter((i): i is PlacedItem => i?.kind === 'component' || i?.kind === 'group' || i?.kind === 'text');
    if (!items.length) return undefined;
    let b = items[0]?.bounds as Rect;
    for (const i of items) b = unionRect(b, i.bounds);
    const n = Number(nextIdent(page.objects, OBJECT_PREFIX).slice(OBJECT_PREFIX.length));
    const ident = `${OBJECT_PREFIX}${n}`;
    const style = this.#roleStyle('crossRef', DEFAULT_TEXT_STYLE);
    const measure = this.#measure ? { measure: this.#measure } : {};
    const x = snap(b.x + b.w + this.grid, this.grid);
    const name = createTextBox(`${OBJECT_PREFIX}${n + 1}`, x, snap(b.y, this.grid), XREF_LABEL, { style, link: ident, shown: label || ' ', ...measure });
    const where = createTextBox(`${OBJECT_PREFIX}${n + 2}`, x, snap(name.y1 + name.height + 1, 1), XREF_TARGET, { style, link: ident, shown: '/0.0', ...measure });
    if (opts.showTarget === false) where.visible = false;
    for (const t of [name, where]) b = unionRect(b, { x: t.x1, y: t.y1, w: t.width, h: t.height });
    this.apply('Criar referência cruzada', (p) => {
      commands.addObject(p, name);
      commands.addObject(p, where);
      commands.groupObjects(p, [...items.map((i) => i.ident), name.ident, where.ident], { ident, x1: b.x, y1: b.y, width: b.w, height: b.h, crossRef: { label, ...(opts.target ? { target: opts.target } : {}) } });
    });
    this.setSelection([ident]);
    return ident;
  }

  /** Muda o rótulo, o alvo e a exibição do texto do alvo de uma referência cruzada (6.4). */
  applyCrossReference(ident: string, change: { label: string; target?: string; showTarget: boolean }): void {
    const target = this.crossRefTexts(ident).target;
    this.apply('Referência cruzada', (p) => {
      const g = findObject(p.objects, ident);
      if (g?.kind !== 'group') return;
      g.crossRef = { label: change.label, ...(change.target ? { target: change.target } : {}) };
      const t = target ? findObject(p.objects, target) : undefined;
      if (t?.kind === 'text-box') {
        if (change.showTarget) delete t.visible;
        else t.visible = false;
      }
    });
  }

  /** Textos de rótulo e de alvo de uma referência cruzada. */
  crossRefTexts(ident: string): { label?: string; target?: string } {
    const g = findObject(this.#state.page.objects, ident);
    const out: { label?: string; target?: string } = {};
    if (g?.kind !== 'group') return out;
    for (const o of walkObjects(g.children)) {
      if (o.kind !== 'text-box' || !linkTargetsOf(o).includes(ident)) continue;
      const t = readText(o).text;
      if (t === XREF_LABEL) out.label = o.ident;
      else if (t === XREF_TARGET) out.target = o.ident;
    }
    return out;
  }

  /**
   * Interrupções ligadas a esta pelas linhas da página (6.6, renomear
   * potenciais): segue linhas, derivações e bornes; não inclui a própria.
   */
  connectedInterruptions(ident: string): string[] {
    const { scene } = this.#state;
    const byEnd = new Map<string, LineItem[]>();
    for (const l of scene.items) if (l.kind === 'line') for (const e of l.ends) byEnd.set(e, [...(byEnd.get(e) ?? []), l]);
    const seen = new Set<string>();
    const found = new Set<string>();
    const queue = [`${ident}.A`];
    while (queue.length) {
      const key = queue.pop() as string;
      if (seen.has(key)) continue;
      seen.add(key);
      const owner = objectOf(key);
      const c = scene.components.get(owner);
      if (c?.object.objectRef === INTERRUPTION && owner !== ident) found.add(owner);
      if (c?.object.objectRef === TERMINAL) for (const k of c.connectors) queue.push(`${owner}.${k.key}`);
      for (const l of byEnd.get(key) ?? []) queue.push(l.ends[0] === key ? l.ends[1] : l.ends[0]);
    }
    return [...found];
  }

  /** Texto ligado que mostra a posição do par da interrupção (6.4). */
  /**
   * Bloco gerado (tabela, relatório, diagrama funcional; D146): grupo com o
   * modelo no atributo reservado `key` e os filhos que `build` desenha. Sem
   * `ident`, nasce com o canto em `at`; com ele, os filhos são refeitos no
   * lugar do grupo (o canto de cima à esquerda fica). Devolve o ident.
   */
  setBlock(key: string, model: unknown, build: (ident: () => string, measure: TextMeasure | undefined, group: string) => CircuitObject[], opts: { ident?: string; at?: Point; label: string }): string | undefined {
    const page = this.#state.page;
    const old = opts.ident ? findObject(page.objects, opts.ident) : undefined;
    let n = Number(nextIdent(page.objects, OBJECT_PREFIX).slice(OBJECT_PREFIX.length));
    const ident = old?.kind === 'group' ? old.ident : `${OBJECT_PREFIX}${n++}`;
    const children = build(() => `${OBJECT_PREFIX}${n++}`, this.#measure, ident) as (CircuitObject & { x1: number; y1: number; width: number; height: number })[];
    if (!children.length) return undefined;
    const x0 = Math.min(...children.map((c) => c.x1));
    const y0 = Math.min(...children.map((c) => c.y1));
    const to = old?.kind === 'group' ? { x: old.x1, y: old.y1 } : (opts.at ?? { x: 0, y: 0 });
    for (const c of children) {
      c.x1 += to.x - x0;
      c.y1 += to.y - y0;
    }
    const x1 = Math.max(...children.map((c) => c.x1 + c.width));
    const y1 = Math.max(...children.map((c) => c.y1 + c.height));
    const keep = old?.kind === 'group' ? (old.userData ?? []).filter((a) => a.name !== key) : [];
    this.apply(opts.label, (p) => {
      if (old) commands.removeObjects(p, [ident]);
      for (const c of children) commands.addObject(p, this.#layered(c as ComponentObject | TextBoxObject));
      commands.groupObjects(p, children.map((c) => identOf(c) as string), { ident, x1: to.x, y1: to.y, width: x1 - to.x, height: y1 - to.y, userData: [...keep, { name: key, value: JSON.stringify(model) }] });
    });
    this.setSelection([ident]);
    return ident;
  }

  /** Texto da imagem de contatos ligado à bobina (6.6), se houver. */
  contactImageOf(ident: string): string | undefined {
    for (const o of walkObjects(this.#state.page.objects)) {
      if (o.kind === 'text-box' && o.isLink && linkTargetsOf(o).includes(ident) && readText(o).text === CONTACT_IMAGE) return o.ident;
    }
    return undefined;
  }

  /**
   * Liga ou desliga a imagem de contatos das bobinas (Shift+I, 6.6): um
   * texto ligado logo abaixo de cada uma, que se move e alinha como texto.
   */
  setContactImages(idents: readonly string[], on: boolean): void {
    const { page, scene } = this.#state;
    let n = Number(nextIdent(page.objects, OBJECT_PREFIX).slice(OBJECT_PREFIX.length));
    const added: TextBoxObject[] = [];
    const dropped: string[] = [];
    for (const id of idents) {
      const existing = this.contactImageOf(id);
      const b = scene.components.get(id)?.bounds;
      if (on && !existing && b) added.push(createTextBox(`${OBJECT_PREFIX}${n++}`, snap(b.x, this.grid), snap(b.y + b.h + this.grid, this.grid), CONTACT_IMAGE, { style: this.#roleStyle('crossRef', DEFAULT_TEXT_STYLE), link: id, shown: '—', ...(this.#measure ? { measure: this.#measure } : {}) }));
      else if (!on && existing) dropped.push(existing);
    }
    if (!added.length && !dropped.length) return;
    this.apply(on ? 'Mostrar imagem de contatos' : 'Ocultar imagem de contatos', (p) => {
      for (const t of added) commands.addObject(p, t);
      if (dropped.length) commands.removeObjects(p, dropped);
    });
  }

  #pairText(ident: string): string | undefined {
    for (const o of walkObjects(this.#state.page.objects)) {
      if (o.kind === 'text-box' && o.isLink && linkTargetsOf(o).includes(ident) && readText(o).text === XREF_TARGET) return o.ident;
    }
    return undefined;
  }

  /** Ponta livre de linha no ponto: derivação com uma linha só, sem nada mais preso a ela. */
  #freeLineEnd(at: Point): { junction: string; line: LineItem; index: 0 | 1; end: Point; before: Point } | undefined {
    const { scene } = this.#state;
    for (const item of scene.items) {
      if (item.kind !== 'junction' || !same(item.at, at)) continue;
      const key = `${item.ident}.1`;
      const lines = scene.items.filter((l): l is LineItem => l.kind === 'line' && (l.ends[0] === key || l.ends[1] === key));
      const line = lines[0];
      if (lines.length !== 1 || !line || line.points.length < 2) continue;
      const index = line.ends[0] === key ? 0 : 1;
      const pts = line.points;
      return index === 0
        ? { junction: item.ident, line, index, end: pts[0] as Point, before: pts[1] as Point }
        : { junction: item.ident, line, index, end: pts[pts.length - 1] as Point, before: pts[pts.length - 2] as Point };
    }
    return undefined;
  }

  // ── Elementos gráficos e textos (5.11) ──────────────────────────────

  get strokeStyle(): StrokeStyle {
    return this.#stroke;
  }

  /** Atributos de traço da faixa, para os próximos elementos (5.11). */
  setStrokeStyle(style: StrokeStyle): void {
    this.#stroke = style;
  }

  /** Comando de desenho: entra no modo do elemento (5.11). */
  startDrawing(kind: GraphicKind | 'text', options: DrawOptions = {}): void {
    this.#abort();
    this.#tool = kind === 'text' ? new TextTool(this) : new DrawTool(this, kind, options);
  }

  addGraphic(shape: Shape): string {
    const ident = nextIdent(this.#state.page.objects, OBJECT_PREFIX);
    this.apply('Desenhar', (p) => commands.addObject(p, this.#layered(createGraphic(ident, shape))));
    this.setSelection([ident]);
    return ident;
  }

  /** Opções das cotas novas (4.8 Cotas). */
  dimensionDefaults: DimensionDefaults = DEFAULT_DIMENSIONS;

  /** Cota (5.13): horizontal, vertical, alinhada, angular ou bandeira; Shift mantém o modo. */
  startDimension(mode: DimensionMode, sticky = false): void {
    this.#abort();
    this.#tool = new DimensionTool(this, mode, sticky);
  }

  addDimension(shape: Shape): string {
    const ident = nextIdent(this.#state.page.objects, OBJECT_PREFIX);
    const layer = this.dimensionDefaults.layer;
    const o = createGraphic(ident, shape);
    this.apply('Cota', (p) => commands.addObject(p, layer ? this.#onLayer(o, layer === DEFAULT_LAYER ? undefined : layer) : this.#layered(o)));
    this.setSelection([ident]);
    return ident;
  }

  placeText(at: Point): string {
    const ident = nextIdent(this.#state.page.objects, OBJECT_PREFIX);
    const box = createTextBox(ident, at.x, at.y, NEW_TEXT, { style: this.#roleStyle('text', DEFAULT_TEXT_STYLE), ...(this.#measure ? { measure: this.#measure } : {}) });
    this.apply('Inserir texto', (p) => commands.addObject(p, this.#layered(box)));
    this.setSelection([ident]);
    this.request({ kind: 'edit-text', ident, fresh: true });
    return ident;
  }

  request(r: EditorRequest): void {
    for (const fn of this.#requests) fn(r);
  }

  // ── Instrumentos virtuais (9.2) ─────────────────────────────────────

  /** Começa a inserir um instrumento virtual; sem grandeza, o universal (a primeira ponta escolhe). */
  startInstrument(quantity?: InstrumentQuantity): void {
    this.#abort();
    this.#tool = new InsertInstrumentTool(this, nextIdent(this.#state.page.objects, OBJECT_PREFIX), quantity);
  }

  /** Recoloca uma ponta (diálogo de propriedades): segue o mouse até o próximo clique válido. */
  replaceTip(ident: string, which: TipColor): void {
    const item = this.instrumentItem(ident);
    if (!item) return;
    this.#abort();
    this.#tool = new TipTool(this, item.object, which);
  }

  instrumentItem(ident: string): InstrumentItem | undefined {
    const item = this.#state.scene.byIdent.get(ident);
    return item?.kind === 'instrument' ? item : undefined;
  }

  /** Instrumento sob o ponto da janela: o mostrador ou, com `tips`, uma ponta. */
  instrumentUnder(screen: Point, tips = true): string | undefined {
    const p = this.toPage(screen);
    const tol = HIT_PX / this.#state.view.zoom;
    const scene = this.#state.scene;
    return ((tips ? tipAt(scene, p, Math.max(tol, TIP_GRAB))?.item : undefined) ?? instrumentAt(scene, p, tol))?.ident;
  }

  addInstrument(o: InstrumentObject): void {
    const ident = nextIdent(this.#state.page.objects, OBJECT_PREFIX);
    this.#applyInstrument('Inserir instrumento', (p) => commands.addObject(p, this.#layered({ ...o, ident })));
    if (!this.simulating) this.setSelection([ident]);
  }

  setInstrumentTip(ident: string, which: TipColor, end: string, quantity?: InstrumentQuantity): void {
    this.#applyInstrument('Ponta do instrumento', (p) => commands.setInstrument(p, ident, { [which]: end, ...(quantity ? { quantity } : {}) }));
  }

  moveInstrument(ident: string, dx: number, dy: number): void {
    if (dx || dy) this.#applyInstrument('Mover', (p) => commands.moveObjects(p, [ident], dx, dy));
  }

  /** Diálogo de propriedades do instrumento (9.2). */
  applyInstrument(ident: string, props: InstrumentProps): void {
    this.#applyInstrument('Instrumento', (p) => commands.setInstrument(p, ident, props));
  }

  /** Apagar pelo menu de contexto (também na simulação, 9.2). */
  deleteInstrument(ident: string): void {
    if (this.instrumentItem(ident)) this.#applyInstrument('Excluir', (p) => commands.removeObjects(p, [ident]));
  }

  // ── Diagramas de estados (9.3) ──────────────────────────────────────

  /** Diagrama novo vazio, centrado no ponto da janela, com o canto na grade e selecionado. */
  #insertDiagram(screen: Point): string {
    const ident = nextIdent(this.#state.page.objects, OBJECT_PREFIX);
    const p = this.toPage(screen);
    const d: DiagramObject = { kind: 'diagram', ident, x1: snap(p.x - DIAGRAM_W / 2, this.grid), y1: snap(p.y - DIAGRAM_H / 2, this.grid), width: DIAGRAM_W, height: DIAGRAM_H, traces: [], extra: [] };
    this.apply('Inserir diagrama', (pg) => commands.addObject(pg, this.#layered(d)));
    this.#set({ insert: undefined });
    this.setSelection([ident]);
    return ident;
  }

  diagramItem(ident: string): DiagramItem | undefined {
    const item = this.#state.scene.byIdent.get(ident);
    return item?.kind === 'diagram' ? item : undefined;
  }

  /** Diagrama sob o ponto da janela, se nada da página estiver por cima. */
  diagramUnder(screen: Point): string | undefined {
    const p = this.toPage(screen);
    return diagramAt(this.#state.scene, p)?.ident;
  }

  /** Diálogo de propriedades do diagrama (9.3). */
  applyDiagram(ident: string, props: DiagramProps): void {
    if (this.diagramItem(ident)) this.apply('Diagrama de estados', (p) => commands.setDiagram(p, ident, props));
  }

  /**
   * Grandezas de um componente no diagrama (escolha ao soltar o componente,
   * 9.3): as curvas dele passam a ser `chosen`, no lugar das que já tinha,
   * as novas no fim da lista.
   */
  setDiagramTraces(ident: string, component: string, chosen: readonly DiagramTrace[]): void {
    const d = this.diagramItem(ident)?.object;
    if (!d) return;
    const kept = d.traces.flatMap((t) => {
      if (t.object !== component) return [t];
      const c = chosen.find((x) => x.output === t.output);
      return c ? [{ ...t, ...c }] : [];
    });
    const added = chosen.filter((c) => !d.traces.some((t) => t.object === component && t.output === c.output));
    const traces = [...kept, ...added];
    if (JSON.stringify(traces) !== JSON.stringify(d.traces)) this.apply('Grandezas do diagrama', (p) => commands.setDiagram(p, ident, { traces }));
  }

  setGraphicPoints(ident: string, points: readonly Point[], label: string): void {
    const item = this.#state.scene.components.get(ident);
    const shape = item?.graphic && withVertices(item.graphic, points);
    if (!shape) return;
    // Os vértices novos ficam na página: a rotação e a escala entram no desenho.
    const at = shapeBounds(shape);
    const local = moveShape(shape, -at.x, -at.y);
    this.apply(label, (p) => {
      commands.setGraphic(p, ident, graphicXml(local, at.w, at.h));
      commands.setPlacement(p, ident, { x1: at.x, y1: at.y, width: at.w, height: at.h, rotation: 0, scaleX: 1, scaleY: 1 });
    });
  }

  /** Edição de polilinha (5.11) da linha ou polilinha gráfica dada ou da única selecionada. */
  editVertices(ident = this.#single()): boolean {
    const s = ident ? this.#state.scene.components.get(ident)?.graphic : undefined;
    if (!ident || (s?.kind !== 'line' && s?.kind !== 'polyline')) return false;
    this.#abort();
    this.#tool = new VertexTool(this, ident);
    return true;
  }

  /** Elementos gráficos da seleção, também dentro de grupos. */
  selectedGraphics(): string[] {
    const out: string[] = [];
    const visit = (item: SceneItem | undefined) => {
      if (item?.kind === 'group') item.children.forEach(visit);
      else if (item?.kind === 'component' && item.graphic) out.push(item.ident);
    };
    for (const id of this.#state.selection) visit(this.#state.scene.byIdent.get(id));
    return out;
  }

  /** Atributos de traço nos elementos gráficos dados, numa edição só (5.11). */
  applyStroke(idents: readonly string[], stroke: Partial<StrokeStyle>): void {
    const scene = this.#state.scene;
    const changes = idents.flatMap((ident) => {
      const item = scene.components.get(ident);
      return item?.graphic ? [{ ident, xml: graphicXml(withStroke(item.graphic, stroke), item.symbol.width, item.symbol.height) }] : [];
    });
    if (changes.length) this.apply('Traço', (p) => changes.forEach((c) => commands.setGraphic(p, c.ident, c.xml)));
  }

  /**
   * Traço, preenchimento (`null` tira) e plano de fundo de vários elementos
   * gráficos, numa edição (edição múltipla, 5.12). Só mudam os campos dados.
   */
  applyGraphicStyles(idents: readonly string[], changes: { stroke?: Partial<StrokeStyle>; fill?: string | null; background?: boolean }): void {
    const scene = this.#state.scene;
    const list = idents.flatMap((ident) => {
      const item = scene.components.get(ident);
      if (!item?.graphic) return [];
      let shape = changes.stroke ? withStroke(item.graphic, changes.stroke) : item.graphic;
      if (changes.fill !== undefined && fillable(shape)) shape = changes.fill === null ? withoutFill(shape) : { ...shape, fill: changes.fill };
      return [{ ident, xml: shape === item.graphic ? undefined : graphicXml(shape, item.symbol.width, item.symbol.height) }];
    });
    if (!list.length) return;
    this.apply('Propriedades', (p) => {
      for (const c of list) {
        if (c.xml) commands.setGraphic(p, c.ident, c.xml);
        if (changes.background !== undefined) commands.setZLocation(p, c.ident, changes.background ? -1 : undefined);
      }
    });
  }

  /** Propriedades de um elemento gráfico (5.11): o desenho, em coordenadas do símbolo, e o plano de fundo. */
  applyGraphicProperties(ident: string, shape: Shape, background: boolean): void {
    const item = this.#state.scene.components.get(ident);
    if (!item?.graphic) return;
    this.apply('Propriedades', (p) => {
      commands.setGraphic(p, ident, graphicXml(shape, item.symbol.width, item.symbol.height));
      commands.setZLocation(p, ident, background ? -1 : undefined);
    });
  }

  /**
   * Texto, estilo, largura fixa e ligação de uma caixa de texto (5.11, 5.12),
   * numa edição só. Texto ligado: `linked`, com ou sem objeto (`link`); só
   * marcadores e atributos de página e projeto não precisam de objeto.
   */
  applyTextProperties(ident: string, props: { text: string; style: TextStyle; width?: number; link?: string; linked?: boolean }): void {
    const objects = this.#state.page.objects;
    const o = findObject(objects, ident);
    if (o?.kind !== 'text-box') return;
    const linked = props.linked ?? !!props.link;
    const content = textContent(props.text, props.style);
    const shown = linked ? displayedText({ ...o, isLink: true, ...(props.link ? { linkRefs: props.link } : {}), content }, objects, this.#scenes.scope) : props.text;
    const size = textSize(shown, props.style, this.#measure);
    const width = props.style.autoWidth ? size.width : Math.max(props.width ?? o.width, 1);
    this.apply('Texto', (p) => commands.setTextBox(p, ident, { content, isLink: linked ? true : undefined, linkRefs: linked ? props.link : undefined, width, height: size.height }));
  }

  /** Muda o estilo (e a pose) de várias caixas de texto, numa edição só (edição múltipla, 5.12). */
  applyTextStyles(idents: readonly string[], style: Partial<TextStyle>): void {
    const scene = this.#state.scene;
    const changes = idents.flatMap((ident) => {
      const item = scene.byIdent.get(ident);
      if (item?.kind !== 'text') return [];
      const next = { ...item.style, ...style };
      if (style.color === undefined && 'color' in style) delete next.color;
      const read = readText(item.object);
      const size = textSize(item.text, next, this.#measure);
      const width = next.autoWidth ? size.width : item.object.width;
      return [{ ident, content: textContent(read.text, next), width, height: size.height }];
    });
    if (changes.length) this.apply('Texto', (p) => changes.forEach((c) => commands.setTextBox(p, c.ident, { content: c.content, width: c.width, height: c.height })));
  }

  // ── Página (5.12, 6.1) ──────────────────────────────────────────────

  // ── Camadas de desenho (5.10) ──────────────────────────────────────

  /** Tabela herdada, camada ativa e "somente a camada ativa"; o que ficou não selecionável sai da seleção. */
  setLayers(view: Partial<LayerView>): void {
    const old = this.#scenes.layers;
    const next = { ...old, ...view };
    if (next.base === old.base && next.active === old.active && next.onlyActive === old.onlyActive && next.types === old.types) return;
    this.#scenes.setLayers(next);
    const scene = this.#scenes.build(this.#state.page);
    const selection = [...this.#state.selection].filter((id) => !scene.frozen.has(id));
    this.#set({ scene, ...(selection.length !== this.#state.selection.size ? { selection: new Set(selection) } : {}) });
  }

  /** Filtro de seleção "depois de selecionar" (5.10): fica só o que é dos tipos dados. */
  filterSelection(types: ReadonlySet<SelectKind>): void {
    const scene = this.#state.scene;
    this.setSelection([...this.#state.selection].filter((id) => {
      const item = scene.byIdent.get(id);
      return item !== undefined && types.has(selectKindOf(item));
    }));
  }

  get layerView(): LayerView {
    return this.#scenes.layers;
  }

  /** Tabela das 256 camadas em vigor na página. */
  get layers(): LayerDef[] {
    return [...this.#state.scene.layers.values()];
  }

  /**
   * Camadas da página: grava só o que muda a tabela herdada; a 0 e a 1 ficam
   * sempre declaradas (19.2) e o que o arquivo trazia de desconhecido se mantém.
   */
  setPageLayers(table: readonly LayerDef[]): void {
    const base = this.#scenes.layers.base;
    const old = this.#state.page.layers;
    const entries: DrawingLayer[] = [];
    table.forEach((def, i) => {
      const prev = old.find((l) => l.ident.trim() === def.ident);
      const diff = layerEntry(def, base[i] ?? def);
      const fixed = def.ident === FRAME_LAYER || def.ident === DEFAULT_LAYER;
      if (!diff && !fixed && !prev?.extra.length && !prev?.extraChildren) return;
      entries.push({
        ...(fixed ? { name: def.name, editable: def.editable } : {}),
        ...diff,
        ident: def.ident,
        extra: prev?.extra ?? [],
        ...(prev?.extraChildren ? { extraChildren: prev.extraChildren } : {}),
      });
    });
    this.apply('Camadas de desenho', (p) => {
      p.layers = entries;
    });
  }

  /** Camada dos objetos novos: a ativa; sem `layer-ref` quando é a padrão. */
  #newLayer(): string | undefined {
    const active = this.#scenes.layers.active;
    return active === DEFAULT_LAYER ? undefined : active;
  }

  #layered<T extends { layerRef?: string }>(o: T): T {
    return this.#onLayer(o, this.#newLayer());
  }

  #onLayer<T extends { layerRef?: string }>(o: T, layer: string | undefined): T {
    if (layer) return { ...o, layerRef: layer };
    if (o.layerRef === undefined) return o;
    const { layerRef: _, ...rest } = o;
    return rest as T;
  }

  /** Arquivo, projeto e lugar da página, para marcadores e atributos herdados (5.12). */
  setEnvironment(env: TextEnvironment): void {
    const { separator: _, ...rest } = env;
    this.#scenes.setEnvironment(this.#separator ? { ...rest, separator: this.#separator } : rest);
    const frame = this.#frameField(this.#state.page, this.#state.sheet);
    this.#set({ scene: this.#scenes.build(this.#state.page), frame: frame.frame });
  }

  get environment(): TextEnvironment {
    return this.#scenes.environment;
  }

  /** Texto do alvo das interrupções e referências cruzadas (6.4); só refaz a cena se algum mudou. */
  setTargets(targets: ReadonlyMap<string, string>): void {
    const old = this.environment.targets;
    if (old && old.size === targets.size && [...targets].every(([k, v]) => old.get(k) === v)) return;
    if (!old?.size && !targets.size) return;
    this.setEnvironment({ ...this.environment, targets });
  }

  /** Tabela de traduções do projeto (D145); só refaz a cena se mudou. */
  setTranslations(table: ReadonlyMap<string, string>): void {
    const old = this.environment.translations;
    if (old && old.size === table.size && [...table].every(([k, v]) => old.get(k) === v)) return;
    if (!old?.size && !table.size) return;
    this.setEnvironment({ ...this.environment, translations: table });
  }

  #separator: string | undefined;

  /** Vários atributos numa linha de texto ligado, separados por `sep` (Aparência do projeto); sem ele, um por linha. */
  setTextSeparator(sep: string | undefined): void {
    if ((sep || undefined) === this.#separator) return;
    this.#separator = sep || undefined;
    this.setEnvironment(this.environment);
  }

  /** Escopo com que os textos ligados são resolvidos (marcadores, atributos de página e projeto). */
  get textScope(): TextScope {
    return this.#scenes.scope;
  }

  /**
   * Propriedades da página (6.1). Mudar o módulo M reescala os símbolos
   * existentes em torno do eixo de cada um, com as linhas presas refeitas;
   * o quadro não muda.
   */
  setPageProperties(info: PageInfo): void {
    const before = drawingModule(this.#state.page.properties);
    const factor = info.module !== undefined && info.module > 0 ? info.module / before : 1;
    let rescale: Recipe<CircuitPage> | undefined;
    if (Math.abs(factor - 1) > 1e-9) {
      const poses = new Map<string, Required<Pose>>();
      for (const [ident, item] of this.#state.scene.components) {
        const now = poseOf(item.object);
        poses.set(ident, { rotation: now.rotation, scaleX: now.scaleX * factor, scaleY: now.scaleY * factor });
      }
      rescale = this.#poseRecipe(poses);
    }
    this.apply('Propriedades da página', (p) => {
      rescale?.(p);
      commands.setPageProperties(p, info);
    });
  }

  #single(): string | undefined {
    const sel = [...this.#state.selection];
    return sel.length === 1 ? sel[0] : undefined;
  }

  // ── Vista (4.7) ─────────────────────────────────────────────────────

  resize(size: ScreenSize): void {
    if (size.width === this.#state.size.width && size.height === this.#state.size.height) return;
    const first = !this.#sized;
    this.#sized = true;
    const { scene, sheet } = this.#state;
    const target = this.#fitObjects && scene.bounds ? inflate(scene.bounds, 2 * M) : sheet;
    this.#set({ size, ...(first ? { view: fit(target, size) } : {}) });
  }

  /** Mostrar os objetos, não a folha, quando a janela da página aparecer (exercícios, 7.4). */
  fitOnShow(): void {
    if (this.#sized) this.zoomAll();
    else this.#fitObjects = true;
  }

  /** Vista e tamanho de outra janela da mesma página, que passa a mandar no editor (4.1). */
  setViewport(view: View, size: ScreenSize): void {
    this.#sized = true;
    this.#set({ view, size });
  }

  zoomBy(factor: number, screen?: Point): void {
    const { view, size } = this.#state;
    this.#set({ view: zoomAt(view, screen ?? { x: size.width / 2, y: size.height / 2 }, view.zoom * factor) });
  }

  zoomPercent(percent: number): void {
    this.setView(withPercent(this.#state.view, percent, this.#state.size), true);
  }

  /** Mostrar tudo (End): os objetos, ou a folha numa página vazia. */
  zoomAll(): void {
    const { scene, sheet, size } = this.#state;
    this.setView(fit(scene.bounds ? inflate(scene.bounds, 2 * M) : sheet, size), true);
  }

  /**
   * Localizar alvo (5.12, 10.6): seleciona o objeto e, se ele não estiver
   * inteiro na janela, centra a vista nele sem mudar o zoom.
   */
  reveal(ident: string): boolean {
    const item = this.#state.scene.byIdent.get(ident) ?? this.#state.scene.components.get(ident);
    if (!item) return false;
    this.setSelection([ident]);
    this.#bringIntoView(item.bounds);
    return true;
  }

  /** Centra a vista no retângulo se ele não estiver inteiro na janela, sem mudar o zoom. */
  #bringIntoView(b: Rect): void {
    const { view, size } = this.#state;
    const seen = visibleRect(view, size);
    if (b.x >= seen.x && b.y >= seen.y && b.x + b.w <= seen.x + seen.w && b.y + b.h <= seen.y + seen.h) return;
    this.setView({ ...view, x: b.x + b.w / 2 - seen.w / 2, y: b.y + b.h / 2 - seen.h / 2 }, true);
  }

  /**
   * Verificar desenho (5.14): mensagens da página. `enabled`: as ligadas
   * nas opções; `physicalOnly`: só as relevantes para a física (8.2).
   */
  check(options: { enabled?: ReadonlySet<CheckCode>; physicalOnly?: boolean; ignoreRange?: boolean; units?: DisplayUnits; signalOut?: (classId: string, connector: string) => boolean; project?: CheckContext['project'] } = {}): CheckMessage[] {
    const { enabled, ...rest } = options;
    const { page, scene, sheet } = this.#state;
    const translations = this.environment.translations;
    return checkDrawing({ page, scene, sheet, ...(translations ? { translations } : {}), ...rest }, enabled);
  }

  /** Seleciona os objetos de mensagens da verificação (5.14) e mostra o primeiro. */
  selectObjects(objects: Iterable<string>): void {
    const { page, scene } = this.#state;
    const list = selectableOf(page, scene, objects);
    this.setSelection(list);
    const first = list[0] ? scene.byIdent.get(list[0]) : undefined;
    if (first) this.#bringIntoView(first.bounds);
  }

  /** Última vista (Backspace). */
  lastView(): boolean {
    const view = this.#views.pop();
    if (view) this.#set({ view });
    return view !== undefined;
  }

  get hasLastView(): boolean {
    return this.#views.length > 0;
  }

  /** Zoom por área: o próximo retângulo arrastado vira a vista. */
  startZoomArea(): void {
    this.#abort();
    this.#tool = new ZoomAreaTool(this);
  }

  // ── Entrada ─────────────────────────────────────────────────────────

  pointerDown(e: PointerInput): void {
    if (e.button === 2) {
      this.#abort();
      return;
    }
    if (e.button === 1) {
      const resume = this.#tool;
      this.#tool = new PanTool(this, () => {
        this.#tool = resume;
      });
    }
    this.#tool.down(e);
  }

  pointerMove(e: PointerInput): void {
    this.#set({ pointer: this.toPage(e.screen) });
    this.#tool.move(e);
  }

  pointerUp(e: PointerInput): void {
    this.#tool.up(e);
  }

  pointerLeave(): void {
    if (this.#state.pointer) this.#set({ pointer: undefined });
    if (this.#tool instanceof PlaceTool) this.#tool.leave();
  }

  /** Tecla do zoom pela roda e sentido (opções, Aparência): `none` dá zoom sem tecla e rola com Ctrl. */
  wheelZoom: { key: 'ctrl' | 'none'; invert: boolean } = { key: 'ctrl', invert: false };

  /** Roda: rola a página; com a tecla do zoom (Ctrl, ou nenhuma), zoom em torno do mouse (4.7). */
  wheel(e: WheelInput): void {
    const { view } = this.#state;
    const zoom = this.wheelZoom.key === 'none' ? !e.ctrl && !e.shift : e.ctrl;
    if (zoom) this.#set({ view: zoomAt(view, e.screen, view.zoom * WHEEL_ZOOM ** (this.wheelZoom.invert ? e.dy : -e.dy)) });
    else if (e.shift) this.#set({ view: pan(view, -e.dy, 0) });
    else this.#set({ view: pan(view, -e.dx, -e.dy) });
  }

  /** Esc: interrompe a operação em curso ou cancela a seleção (5.1). */
  /** Esc: interrompe a operação em curso; sem nenhuma, desliga o modo de rotação ou escala; senão limpa a seleção. */
  escape(): void {
    if (this.#abort()) return;
    if (this.#state.poseMode) this.#set({ poseMode: undefined });
    else this.setSelection([]);
  }

  // ── Interno ─────────────────────────────────────────────────────────

  /** Estilo de um texto novo do tipo dado: fonte e altura das opções. */
  #roleStyle(role: TextRole, base: TextStyle): TextStyle {
    const f = this.textFonts[role];
    return { ...base, font: f.font || this.defaultFont, height: f.height };
  }

  #newSymbol(classId: string) {
    return symbolFor(this.#symbols, createComponent(classId, { ident: 'preview' }));
  }

  /** Símbolo da prévia: o mesmo enquanto a classe não muda. */
  #insertSymbol(classId: string) {
    const prev = this.#state.insert;
    return prev?.kind === 'class' && prev.classId === classId ? prev.symbol : this.#newSymbol(classId);
  }

  /** Cena dos objetos de um símbolo de biblioteca, numa página provisória. */
  #sourceScene(objects: readonly CircuitObject[]): Scene {
    let scene = this.#sourceScenes.get(objects);
    if (!scene) {
      this.#previewScenes ??= new SceneBuilder(this.#symbols, this.grid, this.#measure);
      scene = this.#previewScenes.build({ ...this.#state.page, objects: [...objects], symbols: [] });
      this.#sourceScenes.set(objects, scene);
    }
    return scene;
  }

  /** Deslocamento, em passos da grade, que leva o centro dos objetos ao ponto da janela. */
  #sourceOffset(scene: Scene, screen: Point): { dx: number; dy: number } {
    const b = scene.bounds ?? { x: 0, y: 0, w: 0, h: 0 };
    const p = this.toPage(screen);
    return { dx: snap(p.x - (b.x + b.w / 2), this.grid), dy: snap(p.y - (b.y + b.h / 2), this.grid) };
  }

  /** Canto e tamanho de um componente novo centrado no ponto da janela. */
  /** Lugar do símbolo solto no ponto da tela, na escala do módulo M da página (6.1). */
  #dropPlace(classId: string, screen: Point, symbol = this.#insertSymbol(classId)): { x1: number; y1: number; width: number; height: number; scaleX?: number; scaleY?: number } {
    const f = this.moduleScale;
    const pose = Math.abs(f - 1) > 1e-9 ? { scaleX: f, scaleY: f } : {};
    const { w, h } = placedSize(symbol, pose);
    const p = this.toPage(screen);
    return { x1: snap(p.x - w / 2, this.grid), y1: snap(p.y - h / 2, this.grid), width: w, height: h, ...pose };
  }

  /** Interrompe a ferramenta em curso e volta à seleção; devolve false se não havia nada em curso. */
  #abort(): boolean {
    const busy = this.#tool.cancel();
    if (this.#tool === this.#idle) return busy;
    this.#tool = this.#idle;
    return true;
  }

  /** Ligação pelo ident (5.5). */
  lineItem(ident: string): LineItem | undefined {
    const item = this.#state.scene.byIdent.get(ident);
    return item?.kind === 'line' ? item : undefined;
  }

  /** Ligação sob o ponto da tela (duplo clique, 5.5). */
  lineUnder(screen: Point): string | undefined {
    return lineAt(this.#state.scene, this.toPage(screen), HIT_PX / this.#state.view.zoom)?.item.ident;
  }

  /** Campos do diálogo da linha (5.5). */
  lineFields(ident: string): LineFields | undefined {
    const item = this.lineItem(ident);
    return item ? lineFields(this.#state.page, item) : undefined;
  }

  /**
   * Propriedades da linha (5.5) numa edição só. Ligar "ligação reta" deixa
   * um segmento de ponta a ponta; desligar traça de novo pelo roteador.
   */
  applyLineProperties(ident: string, changes: LineChanges): void {
    const item = this.lineItem(ident);
    if (!item || !hasLineChanges(changes)) return;
    const was = !!item.object.look?.straight;
    const now = changes.look ? !!changes.look.straight : was;
    const ends = [item.points[0], item.points[item.points.length - 1]] as [Point, Point];
    const path = was === now ? undefined : now ? ends : this.#routeOf(item);
    const lineIdent = nextIdent(this.#state.page.objects, OBJECT_PREFIX);
    this.apply('Propriedades da linha', (p) => {
      writeLineChanges(p, ident, changes, lineIdent);
      if (path) commands.setConnectPoints(p, ident, relative(path));
    });
  }

  /** Traçado novo de uma linha pelo roteador, entre as pontas atuais. */
  #routeOf(item: LineItem): Point[] | undefined {
    const scene = this.#state.scene;
    const ea = scene.ends.get(item.ends[0]);
    const eb = scene.ends.get(item.ends[1]);
    if (!ea || !eb) return undefined;
    const obstacles = scene.items.filter((i) => (i.kind === 'component' && !i.graphic) || i.kind === 'group').map((i) => i.bounds);
    const lines = scene.items.flatMap((i) => (i.kind === 'line' && i !== item ? [i.points] : []));
    return route(routeEnd(ea), routeEnd(eb), obstacles, this.grid, lines);
  }

  /** Linhas presas aos componentes reposicionados, traçadas de novo pelo roteador. */
  #reroute(placed: readonly ComponentItem[]): LinePlan {
    const scene = this.#state.scene;
    const ends = new Map<string, EndPoint>();
    const bounds = new Map<string, Rect>();
    for (const c of placed) {
      bounds.set(c.ident, c.bounds);
      for (const k of c.connectors) if (k.wired) ends.set(`${c.ident}.${k.key}`, { key: `${c.ident}.${k.key}`, object: c.ident, at: k.at, dir: k.dir, type: k.type, junction: false });
    }
    const obstacles = scene.items.filter((i) => (i.kind === 'component' && !i.graphic) || i.kind === 'group').map((i) => bounds.get(i.ident) ?? i.bounds);
    const plan = new LinePlan();
    const affected = scene.items.filter((i): i is LineItem => i.kind === 'line' && (ends.has(i.ends[0]) || ends.has(i.ends[1])));
    const lines = scene.items.flatMap((i) => (i.kind === 'line' && !affected.includes(i) ? [i.points] : []));
    for (const item of affected) {
      const ea = ends.get(item.ends[0]) ?? scene.ends.get(item.ends[0]);
      const eb = ends.get(item.ends[1]) ?? scene.ends.get(item.ends[1]);
      if (!ea || !eb) continue;
      // Ligação reta (5.5): segue as pontas sem roteador.
      const path = item.object.look?.straight ? [ea.at, eb.at] : route(routeEnd(ea), routeEnd(eb), obstacles, this.grid, lines);
      plan.reshape.set(item.ident, path);
      lines.push(path);
    }
    return plan;
  }

  #travel(step: () => boolean): boolean {
    this.#abort();
    const before = new Set(this.#state.page.objects);
    if (!step()) return false;
    const changed = this.#state.page.objects.filter((o) => !before.has(o)).map(identOf);
    this.setSelection(changed.filter((id): id is string => id !== undefined && this.#state.scene.byIdent.has(id)));
    return true;
  }

  #remember(): void {
    this.#views.push(this.#state.view);
    if (this.#views.length > VIEW_MEMORY) this.#views.shift();
  }

  #historyFlags() {
    const h = this.history;
    return { canUndo: h.canUndo, canRedo: h.canRedo, undoLabel: h.undoLabel, redoLabel: h.redoLabel, modified: h.isModified };
  }

  #pageChanged(page: CircuitPage): void {
    const scene = this.#scenes.build(page);
    const selection = new Set([...this.#state.selection].filter((id) => scene.byIdent.has(id)));
    const f = this.#state.linkFocus;
    const linkFocus = f && scene.components.get(f.ident)?.connectors.some((c) => c.key === f.key && c.link) ? f : undefined;
    const sheet = sheetOf(page);
    this.#set({ page, scene, selection, linkFocus, sheet, ...this.#frameField(page, sheet), ...this.#historyFlags() });
  }

  /**
   * Quadro em efeito (6.2): o da página ou, se ela herda, o do ambiente
   * (pasta ou projeto), desenhado sobre a folha com os textos da página.
   * Refeito só quando mudam as propriedades, o ambiente ou a folha.
   */
  #frameField(page: CircuitPage, sheet: Rect): { frame: FrameView | undefined } {
    const env = this.#scenes.environment;
    const m = this.#frameMemo;
    if (m && m.props === page.properties && m.env === env && m.w === sheet.w && m.h === sheet.h) return { frame: m.view };
    const own = drawingFrameOf(page.properties);
    const frame = own.inherit ? env.frame : own;
    let view: FrameView | undefined;
    if (frame && hasFrame(frame)) {
      const layout = frame.spec ? layoutFrame(frame.spec, sheet, textScope(page, env)) : undefined;
      let scene: Scene | undefined;
      if (frame.objects) {
        const { objects, symbols } = frameObjects(frame);
        this.#frameScenes ??= new SceneBuilder(this.#symbols, this.grid, this.#measure);
        this.#frameScenes.setEnvironment(env);
        scene = this.#frameScenes.build({ ...page, objects, symbols });
      }
      view = { frame, ...(layout ? { layout } : {}), ...(scene ? { scene } : {}) };
    }
    this.#frameMemo = { props: page.properties, env, w: sheet.w, h: sheet.h, view };
    return { frame: view };
  }

  /** Divisões da página (6.3): as do quadro nos eixos em que ele as mostra; nos outros, as gravadas na página. */
  get divisions(): PageDivisions {
    const own = pageDivisions(this.#state.page.properties);
    const d = this.#state.frame?.layout?.divisions;
    return { rows: d?.rows ?? own.rows, cols: d?.cols ?? own.cols };
  }

  /** Escala dos símbolos pelo módulo M da página (6.1): 1 com o M padrão de 1,5 mm. */
  get moduleScale(): number {
    return drawingModule(this.#state.page.properties) / 1.5;
  }

  #set(patch: Partial<EditorState>): void {
    this.#state = { ...this.#state, ...patch };
    for (const l of this.#listeners) l();
  }
}
