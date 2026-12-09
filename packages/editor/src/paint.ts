/** Desenho de uma página do editor em Canvas 2D: folha, grade, linhas, objetos, derivações, seleção e prévias. */
import { argbToCss, capFromXml, dashPattern, drawSymbol, M, RULER_BAR, type Shape, type Values } from '@sf/symbols';
import { type DiagramData, type DiagramItem } from './diagrams/diagram.ts';
import { drawDiagram } from './diagrams/draw.ts';
import { inflate, intersects, type Matrix, type Point, type Rect } from './geometry.ts';
import { drawInstrument, drawReferenceArrow } from './instruments/draw.ts';
import { type InstrumentItem, instrumentItem, instrumentText } from './instruments/instrument.ts';
import { type JunctionItem, LINK_TEXT, type LineItem, type LinkLabel, type PlacedConnector, type PlacedItem, type Scene } from './scene.ts';
import type { ConnectorRef } from './couplings/labels.ts';
import type { RulerPlace } from './couplings/ruler.ts';
import { BELT_DASH, type LineFlow } from './simulation/flow.ts';
import { DEFAULT_QUANTITIES, type FrameReader, type QuantitySettings, type ValueLabel } from './simulation/quantities.ts';
import type { EditorState } from './state.ts';
import { drawTextItem } from './text/draw.ts';
import { paintFrame } from './frame/paint.ts';
import { visibleRect } from './viewport.ts';
import { FRAME_LAYER, type LayerDef, layerOf } from './layers.ts';
import type { LineLook } from '@sf/document';
import { type ComponentItem, type TextItem } from './scene.ts';
import { lineJumps, traceWithJumps } from './lines/jumps.ts';
import { linkTargets, readText } from './text/textbox.ts';
import type { RoleFont } from './text/roles.ts';
import { mechanicalContacts } from './cad/mechanical.ts';
import { currentPaths } from './cad/contacts.ts';
import { type ContactDecoration, contactDecorations, type Decoration } from './cad/decoration.ts';

export interface Palette {
  workspace: string;
  sheet: string;
  sheetEdge: string;
  grid: string;
  symbol: string;
  selection: string;
  rubber: string;
  rubberFill: string;
  /** Destino proibido ao ligar (5.2). */
  blocked: string;
  /** Linhas de alinhamento (5.10). */
  guide: string;
}

export const LIGHT_PALETTE: Palette = {
  workspace: '#dcdcdc',
  sheet: '#ffffff',
  sheetEdge: '#9a9a9a',
  grid: '#a8a8a8',
  symbol: '#000000',
  selection: '#0063b1',
  rubber: '#0063b1',
  rubberFill: 'rgba(0, 99, 177, 0.08)',
  blocked: '#c50f1f',
  guide: '#e00000',
};

export interface PaintOptions {
  /** Pixels do dispositivo por pixel CSS. */
  dpr: number;
  /** Grade visível (5.10) e o passo dela, em unidades da página. */
  grid?: number;
  palette?: Palette;
  /** Identificações de conectores exibidas (5.6): nenhuma, só dos selecionados ou todas (padrão). */
  connectorLabels?: ConnectorLabels;
  /** Designações internas dos conectores nos símbolos (5.6); padrão ligado. */
  designations?: boolean;
  /** Moldura nos rótulos de ligação que não escolheram (10.6). */
  linkFrames?: boolean;
  /** Grade em pontos (padrão) ou em linhas (opções, Aparência). */
  gridStyle?: 'dots' | 'lines';
  /** Fonte dos textos dos símbolos (opções, Aparência); padrão Arial. */
  font?: string;
  /** Fonte e altura das identificações de conector; fonte dos rótulos de ligação (opções, Textos). */
  connectorFont?: RoleFont;
  linkFont?: string;
  /** Moldura em volta da identificação dos componentes fluídicos e elétricos (opções, Aparência). */
  designationFrames?: DesignationFrames;
  /** Troca de textos do símbolo de cada componente (numeração das portas, Aparência do projeto). */
  relabel?: Relabel;
  /** Saltos onde as linhas se cruzam (Aparência do projeto). */
  lineJumps?: boolean;
  /** Números dos contatos (identificação dos conectores elétricos); padrão ligado (Aparência). */
  contactNumbers?: boolean;
  /** Simulação em andamento (8.7): animação dos símbolos, mostradores e cor das linhas pelo estado. */
  simulation?: SimulationPaint;
  /** Unidades e casas decimais das grandezas (8.7), também nos instrumentos virtuais; padrão os de fábrica. */
  quantities?: QuantitySettings;
  /** Registro da simulação aberta, ou da última, para os diagramas de estados (9.3). */
  diagrams?: DiagramData;
  /** Variáveis de exibição dos símbolos, também na edição (texto do GRAFCET, 12.2). */
  symbolView?: Values;
  /** Cores com nome dos símbolos (cores do GRAFCET das opções, 4.8). */
  symbolPalette?: Readonly<Record<string, string>>;
  /** Contorno da folha (Bordas de página, Vista > Auxílios); padrão ligado. */
  sheetEdge?: boolean;
  /** Setas de referência nos instrumentos elétricos (8.7). */
  referenceArrows?: boolean;
  /** NA acionado na posição inicial do cilindro desenhado fechado, fora da simulação (Aparência, 10.4). */
  openAsClosed?: boolean;
  /** Numeração dos caminhos de corrente (tecla N, 6.6): rótulo da coluna em x. */
  pathNumbers?: (x: number) => string;
  /** Objetos com aviso da verificação em segundo plano (4.7): ganham uma marca. */
  warnings?: ReadonlySet<string>;
}

/** O que a simulação muda no desenho da página (8.7). */
export interface SimulationPaint {
  /** Variáveis de animação de um componente (ident na página); ausente, em repouso. */
  values(ident: string): Values | undefined;
  /** Cor da linha pelo estado do domínio; ausente, a cor de sempre. */
  lineColor(line: LineItem): string | undefined;
  /** Valores de grandezas junto aos conectores e componentes (8.7). */
  labels?: readonly ValueLabel[];
  /** Leitura do quadro para os instrumentos virtuais (9.2). */
  read?: FrameReader;
  /** Textos soltos da simulação, na página (nome da envolvente no parcial, 12.5). */
  notes?: readonly { at: Point; text: string; color: string }[];
  /** Fluxo ao longo da linha (8.7): sentido e fase da esteira; ausente, parada ou sem fluxo. */
  flow?(line: LineItem): LineFlow | undefined;
  /** Seta no meio de cada segmento no sentido do fluxo (8.7). */
  flowArrows?: boolean;
}

export type ConnectorLabels = 'none' | 'selected' | 'all';

/** Raio do círculo dos conectores livres, em unidades da página (5.2). */
const CONNECTOR_R = 1.5;
/** Raio do ponto cheio das derivações com 3 ou 4 linhas (5.3). */
const JUNCTION_R = 1.5;
/** Espessura das linhas de ligação, em unidades (a mesma dos símbolos). */
const LINE_W = 1;
/** Raio do realce do destino ao ligar. */
const TARGET_R = 3;
/** Tamanho do texto junto ao mouse, em pixels CSS. */
const LABEL_PX = 12;
/** Altura da identificação dos conectores, em unidades da página. */
const CONNECTOR_TEXT = 7;
/** Altura dos valores de grandezas (8.7), em unidades da página. */
const VALUE_TEXT = 6;
const VALUE_COLOR = '#0b3d91';
const VALUE_BACK = 'rgba(255, 255, 255, 0.85)';

/** Distância mínima entre pontos da grade, em pixels do dispositivo. */
const GRID_MIN_PX = 8;

/** Lado das alças de vértice (edição de polilinha, 5.11), em pixels. */
const HANDLE_PX = 7;
/** Meio tamanho da marca do encaixe de objeto (5.10), em pixels. */
const SNAP_MARK_PX = 5;

const scaleOf = (m: Matrix) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));

export interface DesignationFrames {
  fluid: boolean;
  electric: boolean;
}

export type Relabel = (item: ComponentItem) => ((text: string) => string) | undefined;

const FLUID_TYPES = new Set(['pneumatic', 'hydraulic']);
const ELECTRIC_TYPES = new Set(['electric', 'electric-label', 'prop-electric-label']);

/** Número de contato (13, 14, 21...): some com "Mostrar o número dos contatos" desligado. */
const isContactNumber = (t: string) => /^\d+$/.test(t);

/** O componente leva moldura na identificação: fluídico ou elétrico, pelo tipo dos conectores. */
function framed(item: ComponentItem | undefined, f: DesignationFrames | undefined): boolean {
  if (!item || !f || (!f.fluid && !f.electric)) return false;
  const types = item.symbol.connectors.map((c) => c.type as string);
  return (f.fluid && types.some((t) => FLUID_TYPES.has(t))) || (f.electric && types.some((t) => ELECTRIC_TYPES.has(t)));
}

/** Texto ligado que mostra a identificação de um componente com moldura. */
function framedText(item: TextItem, scene: Scene, f: DesignationFrames | undefined): boolean {
  if (!f || (!f.fluid && !f.electric) || item.style.frame || !item.object.isLink) return false;
  if (readText(item.object).text !== 'Designation') return false;
  const target = linkTargets(item.object)[0];
  return framed(target ? scene.components.get(target) : undefined, f);
}

interface ItemLook {
  contactNumbers?: boolean;
  /** Decoração dos contatos simples pela origem do rótulo (10.4). */
  decorations?: ReadonlyMap<string, ContactDecoration>;
  /** Desenhar fechado o NA acionado em repouso. */
  openAsClosed?: boolean;
  /** Contatos com ligação mecânica representada (10.5): sem o rótulo. */
  mechanical?: ReadonlySet<string>;
  font?: string;
  connectorFont?: RoleFont;
  linkFont?: string;
  designationFrames?: DesignationFrames;
  relabel?: Relabel;
  /** Textos com a cor gravada neles (sem realce). */
  own?: boolean;
  /** Identificações dos conectores (5.6). */
  labels?: boolean;
  /** Designações internas dos conectores; padrão ligado. */
  designations?: boolean;
  /** Moldura padrão dos rótulos de ligação (10.6). */
  linkFrames?: boolean;
  /** Rótulo escolhido (na cor da seleção) e rótulo arrastado (desenhado pela camada provisória). */
  linkFocus?: ConnectorRef;
  linkDrag?: ConnectorRef;
  focusColor?: string;
  /** Valores da simulação (8.7). */
  simulation?: SimulationPaint;
  /** Variáveis de exibição dos símbolos. */
  view?: Values;
  symbolPalette?: Readonly<Record<string, string>>;
}

function drawItem(g: CanvasRenderingContext2D, item: PlacedItem, scene: Scene, color: string, k: number, look: ItemLook = {}): void {
  if (item.kind === 'group') {
    for (const c of item.children) if (c.kind === 'component' || c.kind === 'group' || c.kind === 'text') drawItem(g, c, scene, color, k, look);
    return;
  }
  if (item.kind === 'text') {
    if (item.object.visible === false) return;
    drawTextItem(g, framedText(item, scene, look.designationFrames) ? { ...item, style: { ...item.style, frame: true } } : item, color, k * scaleOf(item.matrix), !!look.own);
    return;
  }
  const labels = !!look.labels;
  g.save();
  g.transform(...item.matrix);
  const values = look.simulation?.values(item.ident);
  const relabel = look.relabel?.(item);
  const deco = look.decorations?.get(item.ident);
  // NA acionado em repouso (10.4): fora da simulação, a lâmina fechada.
  const base = look.view;
  const view = deco?.restActuated && look.openAsClosed ? (v: string) => (v === 'mode' ? 1 : base?.(v)) : base;
  const hideNumbers = look.contactNumbers === false && item.symbol.connectors.some((c) => ELECTRIC_TYPES.has(c.type as string));
  drawSymbol(g, item.symbol, { color, pixelsPerUnit: k * scaleOf(item.matrix), pagePixels: k, designations: look.designations !== false, ...(look.font ? { font: look.font } : {}), ...(hideNumbers ? { hideDesignation: isContactNumber } : {}), ...(relabel ? { relabel } : {}), ...(view ? { view } : {}), ...(look.symbolPalette ? { palette: look.symbolPalette } : {}), ...(values ? { values, displays: true } : {}) });
  const ruler = scene.rulers.get(item.ident);
  if (ruler?.marks.length) drawRulerMarks(g, ruler.marks, color);
  if (deco) drawDecoration(g, deco.decoration, item.object.objectRef ?? '', color);
  g.restore();
  g.strokeStyle = color;
  g.lineWidth = Math.max(0.5, 1 / k);
  g.setLineDash([]);
  for (const c of item.connectors) {
    if (c.termination) {
      g.save();
      g.transform(...c.termination.matrix);
      drawSymbol(g, c.termination.symbol, { color, pixelsPerUnit: k });
      g.restore();
    } else if (c.wired && !scene.attached.has(`${item.ident}.${c.key}`) && !scene.coupled.has(`${item.ident}.${c.key}`)) {
      g.beginPath();
      g.arc(c.at.x, c.at.y, CONNECTOR_R, 0, 2 * Math.PI);
      g.stroke();
    }
    if (labels && c.label?.shown && (look.contactNumbers !== false || c.type !== 'electric')) drawConnectorLabel(g, c, color, look.connectorFont, relabel);
    if (c.link && !isRef(look.linkDrag, item.ident, c.key) && !look.mechanical?.has(item.ident)) drawLinkLabel(g, c.link, isRef(look.linkFocus, item.ident, c.key) ? (look.focusColor ?? color) : color, !!look.linkFrames, look.linkFont);
  }
}

const isRef = (r: ConnectorRef | undefined, ident: string, key: string) => r?.ident === ident && r.key === key;

/** Marcas da régua de distância (10.3), nas unidades dela: traço no início (e no fim, com a faixa) e o nome em cima. */
function drawRulerMarks(g: CanvasRenderingContext2D, marks: readonly RulerPlace[], color: string): void {
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = 1;
  g.setLineDash([]);
  g.font = `${LINK_TEXT}px Arial, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  const top = RULER_BAR - 6;
  for (const m of marks) {
    g.beginPath();
    g.moveTo(m.x1, RULER_BAR);
    g.lineTo(m.x1, top);
    if (m.x2 > m.x1) {
      g.moveTo(m.x2, RULER_BAR);
      g.lineTo(m.x2, top);
      g.moveTo(m.x1, top + 1);
      g.lineTo(m.x2, top + 1);
    }
    g.stroke();
    g.fillText(m.text, (m.x1 + m.x2) / 2, top - 1);
  }
}

/** Rótulo de ligação (10.6): o texto junto ao conector lógico, com moldura se pedida. */
function drawLinkLabel(g: CanvasRenderingContext2D, l: LinkLabel, color: string, frames: boolean, font?: string): void {
  const { x, y, w, h } = l.bounds;
  g.fillStyle = color;
  g.font = `${LINK_TEXT}px ${font || 'Arial'}, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(l.text, x + w / 2, y + h / 2);
  if (l.frame ?? frames) g.strokeRect(x, y, w, h);
}

/** Direção do múltiplo de 90° mais perto (0 = direita, horário). */
const ANGLE_DIR = ['e', 's', 'w', 'n'] as const;

/** Identificação do conector ao lado do ponto, ao lado da linha (ou da terminação) que sai dele. */
const DECORATIONS = new WeakMap<Scene, ReadonlyMap<string, ContactDecoration>>();

/** Decorações da cena, calculadas uma vez por cena. */
function decorationsOf(scene: Scene): ReadonlyMap<string, ContactDecoration> {
  let d = DECORATIONS.get(scene);
  if (!d) DECORATIONS.set(scene, (d = contactDecorations(scene)));
  return d;
}

/**
 * Símbolo do acionamento ao lado da lâmina do contato simples (10.4), em
 * coordenadas do símbolo (o de 4 M por 6 M): haste tracejada saindo do meio
 * da lâmina para a esquerda e, na ponta, o acionamento — arco de retardo
 * (aberto para a esquerda na ligação, para a direita no desligamento),
 * quadrado com "p" (pressão) ou rolete (fim de curso).
 */
function drawDecoration(g: CanvasRenderingContext2D, d: Decoration, classId: string, color: string): void {
  const blade = /Break/.test(classId) ? { x: 15, y: 17 } : /Changeover/.test(classId) ? { x: 11, y: 17 } : { x: 8.5, y: 17.5 };
  const tip = 2;
  g.save();
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = 0.7;
  g.beginPath();
  if (d === 'delayOn' || d === 'delayOff') {
    // Duas hastes paralelas até o arco.
    for (const dy of [-1.2, 1.2]) {
      g.moveTo(blade.x, blade.y + dy);
      g.lineTo(tip + 1.5, blade.y + dy);
    }
    g.stroke();
    g.beginPath();
    if (d === 'delayOn') g.arc(tip + 1.5, blade.y, 3, Math.PI / 2, (3 * Math.PI) / 2);
    else g.arc(tip - 1.5, blade.y, 3, -Math.PI / 2, Math.PI / 2);
    g.stroke();
  } else {
    g.setLineDash([2, 1.5]);
    g.moveTo(blade.x, blade.y);
    g.lineTo(tip + 2, blade.y);
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    if (d === 'pressure') {
      g.rect(tip - 4, blade.y - 3, 6, 6);
      g.stroke();
      g.font = '4.5px Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('p', tip - 1, blade.y + 0.3);
    } else {
      // Rolete na ponta de uma alavanca curta.
      g.moveTo(tip + 2, blade.y);
      g.lineTo(tip - 1, blade.y);
      g.stroke();
      g.beginPath();
      g.arc(tip - 3, blade.y, 2, 0, 2 * Math.PI);
      g.stroke();
    }
  }
  g.restore();
}

/** Número de cada caminho de corrente, logo acima do topo dele (6.6). */
function drawPathNumbers(g: CanvasRenderingContext2D, scene: Scene, label: (x: number) => string, color: string): void {
  g.fillStyle = color;
  g.font = 'bold 9px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  for (const p of currentPaths(scene)) {
    const text = label(p.x);
    if (text) g.fillText(text, p.x, p.top - M);
  }
}

function drawConnectorLabel(g: CanvasRenderingContext2D, c: PlacedConnector, color: string, font?: RoleFont, relabel?: (t: string) => string): void {
  const raw = c.label?.text;
  if (!raw) return;
  const text = relabel ? relabel(raw) : raw;
  // Afastamento lateral: além da meia largura da terminação, se houver.
  const side = c.termination ? M + 1 : 2;
  const dir = c.termination ? ANGLE_DIR[(((Math.round(c.termination.angle / 90) % 4) + 4) % 4) as 0 | 1 | 2 | 3] : c.dir;
  const horizontal = dir === 'e' || dir === 'w';
  g.fillStyle = color;
  g.font = `${font?.height ?? CONNECTOR_TEXT}px ${font?.font || 'Arial'}, sans-serif`;
  g.textAlign = dir === 'w' ? 'right' : 'left';
  g.textBaseline = dir === 's' ? 'top' : 'bottom';
  const dx = horizontal ? (dir === 'w' ? -2 : 2) : side;
  const dy = horizontal ? -side : dir === 's' ? 2 : -2;
  g.fillText(text, c.at.x + dx, c.at.y + dy);
}

/**
 * Valores de grandezas (8.7): ao lado do conector, do lado oposto ao da
 * identificação (abaixo das linhas horizontais, à esquerda das verticais);
 * os do componente, centrados abaixo dele. Vários no mesmo lugar empilham.
 */
function drawValueLabels(g: CanvasRenderingContext2D, labels: readonly ValueLabel[], visible: Rect): void {
  const line = VALUE_TEXT + 1;
  g.font = `${VALUE_TEXT}px Arial, sans-serif`;
  g.textBaseline = 'top';
  for (const l of labels) {
    if (!intersects(inflate({ x: l.at.x, y: l.at.y, w: 0, h: 0 }, 60), visible)) continue;
    let { x, y } = l.at;
    let align: CanvasTextAlign;
    if (!l.dir) {
      align = 'center';
      y += 2 + l.row * line;
    } else if (l.dir === 'e' || l.dir === 'w') {
      align = l.dir === 'w' ? 'right' : 'left';
      x += l.dir === 'w' ? -2 : 2;
      y += 1.5 + l.row * line;
    } else {
      align = 'right';
      x -= 2;
      // Acima do conector voltado para cima, a pilha cresce para cima e lê de cima para baixo.
      y += l.dir === 's' ? 2 + l.row * line : -2 - (l.of - l.row) * line;
    }
    const w = g.measureText(l.text).width;
    const left = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    g.fillStyle = VALUE_BACK;
    g.fillRect(left - 0.5, y - 0.5, w + 1, line);
    g.fillStyle = VALUE_COLOR;
    g.textAlign = align;
    g.fillText(l.text, x, y);
  }
}

/**
 * Ligação com a aparência própria (5.5): cor, espessura, estilo, pontas.
 * `lit` (realce da seleção) vale sobre a cor do estado na simulação (8.7),
 * que vale sobre a cor própria.
 */
/** Camada de desenho do objeto (5.10). */
const layerDef = (scene: Scene, o: { layerRef?: string | undefined }): LayerDef | undefined => scene.layers.get(layerOf(o));

/** Aparência da linha com o estilo e a espessura da camada onde a linha não tem os seus (5.10). */
function lineLook(scene: Scene, item: LineItem): LineLook | undefined {
  const def = layerDef(scene, item.object);
  if (!def?.dash && !def?.width) return item.object.look;
  return { ...(def.dash ? { dash: def.dash } : {}), ...(def.width ? { width: def.width } : {}), ...item.object.look };
}

function drawLine(g: CanvasRenderingContext2D, item: LineItem, lit: string | undefined, color: string, k: number, state?: string, look = item.object.look, jumps?: ReadonlyMap<number, readonly number[]>): void {
  if (jumps && !look?.startCap && !look?.endCap) {
    // Com saltos: o traço é o mesmo, desenhado aqui (as pontas de seta ficam sem saltos).
    g.strokeStyle = lit ?? state ?? (look?.color ? argbToCss(look.color) : color);
    g.lineWidth = Math.max(look?.width ?? LINE_W, 1 / k);
    g.setLineDash(look?.dash ? dashPattern(look.dash, look.width ?? 1) : []);
    g.beginPath();
    traceWithJumps(g, item.points, jumps);
    g.stroke();
    g.setLineDash([]);
    return;
  }
  if (!look || (!look.color && !look.width && !look.dash && !look.startCap && !look.endCap)) {
    drawPolyline(g, item.points, lit ?? state ?? color, k);
    return;
  }
  const start = capFromXml(look.startCap);
  const end = capFromXml(look.endCap);
  const shape: Shape = {
    kind: 'polyline',
    points: item.points.flatMap((p) => [p.x, p.y]),
    ...(look.width ? { width: look.width } : {}),
    ...(look.dash ? { dash: look.dash } : {}),
    ...(start ? { start } : {}),
    ...(end ? { end } : {}),
  };
  const stroke = lit ?? state ?? (look.color ? argbToCss(look.color) : color);
  drawSymbol(g, { width: 0, height: 0, layers: [{ id: 'line', shapes: [shape] }], connectors: [], displays: [], rest: {} }, { color: stroke, pixelsPerUnit: k });
}

/** Cor dos traços da esteira sobre a linha (8.7). */
const BELT_COLOR = 'rgba(255, 255, 255, 0.9)';
/** Seta do sentido do fluxo: comprimento e largura, em unidades; segmentos mais curtos que `ARROW_MIN` ficam sem. */
const ARROW_L = 5;
const ARROW_W = 3.6;
const ARROW_MIN = 14;

/** Esteira (8.7): traços claros andando sobre a linha, de con1 para con2 com fase crescente. */
function drawBelt(g: CanvasRenderingContext2D, points: readonly Point[], phase: number, k: number): void {
  if (points.length < 2) return;
  g.save();
  g.strokeStyle = BELT_COLOR;
  g.lineWidth = Math.max(LINE_W, 1 / k);
  g.lineCap = 'butt';
  g.setLineDash([...BELT_DASH]);
  g.lineDashOffset = -phase;
  g.beginPath();
  g.moveTo((points[0] as Point).x, (points[0] as Point).y);
  for (let i = 1; i < points.length; i++) g.lineTo((points[i] as Point).x, (points[i] as Point).y);
  g.stroke();
  g.restore();
}

/** Ponta de seta cheia com a ponta em `tip`, apontando na direção unitária (ux, uy). */
function arrowHead(g: CanvasRenderingContext2D, tip: Point, ux: number, uy: number, length: number, width: number): void {
  const bx = tip.x - ux * length;
  const by = tip.y - uy * length;
  g.beginPath();
  g.moveTo(tip.x, tip.y);
  g.lineTo(bx - (uy * width) / 2, by + (ux * width) / 2);
  g.lineTo(bx + (uy * width) / 2, by - (ux * width) / 2);
  g.closePath();
  g.fill();
}

/** Sentido do fluxo (8.7): seta no meio de cada segmento longo o bastante. */
function drawFlowArrows(g: CanvasRenderingContext2D, points: readonly Point[], dir: 1 | -1, color: string): void {
  g.fillStyle = color;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < ARROW_MIN) continue;
    const ux = (dir * (b.x - a.x)) / len;
    const uy = (dir * (b.y - a.y)) / len;
    const mid = { x: (a.x + b.x) / 2 + (ux * ARROW_L) / 2, y: (a.y + b.y) / 2 + (uy * ARROW_L) / 2 };
    arrowHead(g, mid, ux, uy, ARROW_L, ARROW_W);
  }
}

function drawPolyline(g: CanvasRenderingContext2D, points: readonly Point[], color: string, k: number): void {
  if (points.length < 2) return;
  g.strokeStyle = color;
  g.lineWidth = Math.max(LINE_W, 1 / k);
  g.beginPath();
  g.moveTo((points[0] as Point).x, (points[0] as Point).y);
  for (let i = 1; i < points.length; i++) g.lineTo((points[i] as Point).x, (points[i] as Point).y);
  g.stroke();
}

/**
 * Cena inteira numa cor só, sem realces: prévia de um símbolo de biblioteca
 * do usuário preso ao mouse e miniaturas da biblioteca (4.3). `k` é a escala
 * da transformação atual, em pixels por unidade.
 */
export function paintScene(g: CanvasRenderingContext2D, scene: Scene, color: string, k: number, own = false): void {
  g.lineJoin = 'round';
  for (const item of scene.items) if (item.kind === 'line' && !scene.hidden.has(item.ident)) drawLine(g, item, color, color, k, undefined, lineLook(scene, item));
  for (const item of scene.items) {
    if (scene.hidden.has(item.ident)) continue;
    if (item.kind === 'component' || item.kind === 'group' || item.kind === 'text') drawItem(g, item, scene, color, k, { own });
    else if (item.kind === 'junction') drawJunction(g, item.at, item.lines.length, color, k);
  }
}

/** Cor das marcas de aviso da verificação em segundo plano (4.7). */
const WARNING_COLOR = '#e08a00';
/** Lado do triângulo da marca, em pixels. */
const WARNING_PX = 11;

/** Onde fica a marca de aviso do objeto: canto superior direito; numa linha, o meio do segmento do meio. */
export function warningAnchor(scene: Scene, ident: string): Point | undefined {
  if (scene.hidden.has(ident)) return undefined;
  const item = scene.components.get(ident) ?? scene.byIdent.get(ident);
  if (!item) return undefined;
  if (item.kind === 'line') {
    const i = Math.max(0, Math.floor((item.points.length - 1) / 2));
    const a = item.points[i] as Point;
    const b = (item.points[i + 1] ?? a) as Point;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
  return { x: item.bounds.x + item.bounds.w, y: item.bounds.y };
}

/** Triângulo laranja com "!" em cada objeto com aviso (4.7), do mesmo tamanho em qualquer zoom. */
function drawWarnings(g: CanvasRenderingContext2D, scene: Scene, idents: ReadonlySet<string>, px: number, visible: Rect): void {
  const s = WARNING_PX * px;
  for (const id of idents) {
    const at = warningAnchor(scene, id);
    if (!at || !intersects(inflate({ x: at.x, y: at.y, w: 0, h: 0 }, s), visible)) continue;
    g.beginPath();
    g.moveTo(at.x, at.y - s * 0.9);
    g.lineTo(at.x + s * 0.55, at.y + s * 0.1);
    g.lineTo(at.x - s * 0.55, at.y + s * 0.1);
    g.closePath();
    g.fillStyle = WARNING_COLOR;
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = `bold ${s * 0.7}px Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText('!', at.x, at.y - s * 0.02);
  }
}

/** Derivação: ponto cheio com 3 ou 4 linhas, círculo de conector livre com 0 ou 1, nada com 2 (5.3). */
function drawJunction(g: CanvasRenderingContext2D, at: Point, lines: number, color: string, k: number): void {
  g.beginPath();
  if (lines >= 3) {
    g.fillStyle = color;
    g.arc(at.x, at.y, JUNCTION_R, 0, 2 * Math.PI);
    g.fill();
  } else if (lines <= 1) {
    g.strokeStyle = color;
    g.lineWidth = Math.max(0.5, 1 / k);
    g.arc(at.x, at.y, CONNECTOR_R, 0, 2 * Math.PI);
    g.stroke();
  }
}

function drawGrid(g: CanvasRenderingContext2D, area: Rect, step: number, k: number, color: string, style: 'dots' | 'lines' = 'dots'): void {
  let s = step;
  while (s * k < GRID_MIN_PX) s *= 5;
  const dot = 1 / k;
  if (style === 'lines') {
    g.strokeStyle = color;
    g.globalAlpha = 0.45;
    g.lineWidth = dot;
    g.setLineDash([]);
    g.beginPath();
    for (let x = Math.ceil(area.x / s) * s; x <= area.x + area.w; x += s) {
      g.moveTo(x, area.y);
      g.lineTo(x, area.y + area.h);
    }
    for (let y = Math.ceil(area.y / s) * s; y <= area.y + area.h; y += s) {
      g.moveTo(area.x, y);
      g.lineTo(area.x + area.w, y);
    }
    g.stroke();
    g.globalAlpha = 1;
    return;
  }
  g.fillStyle = color;
  for (let x = Math.ceil(area.x / s) * s; x <= area.x + area.w; x += s) {
    for (let y = Math.ceil(area.y / s) * s; y <= area.y + area.h; y += s) g.fillRect(x - dot / 2, y - dot / 2, dot, dot);
  }
}

function clip(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return { x, y, w: Math.min(a.x + a.w, b.x + b.w) - x, h: Math.min(a.y + a.h, b.y + b.h) - y };
}

/** Diagramas de estados (9.3), atrás das linhas e dos símbolos; o arrastado vai junto com a seleção. */
function drawDiagrams(g: CanvasRenderingContext2D, s: EditorState, items: readonly DiagramItem[], pal: Palette, k: number, visible: Rect, data?: DiagramData): void {
  const { drag, diagramDrop } = s.overlay;
  const px = 1 / k;
  for (const item of items) {
    const selected = s.selection.has(item.ident);
    const shift = selected && drag && !drag.copy ? { x: drag.dx, y: drag.dy } : undefined;
    const at = shift ? { ...item.bounds, x: item.bounds.x + shift.x, y: item.bounds.y + shift.y } : item.bounds;
    const lit = diagramDrop === item.ident || (selected && !drag) ? pal.selection : undefined;
    if (intersects(inflate(at, 1), visible)) drawDiagram(g, item, s.scene, { k, ...(lit ? { lit } : {}), ...(shift ? { shift } : {}), ...(data ? { data } : {}) });
    if (selected && drag?.copy) drawDiagram(g, item, s.scene, { k, lit: pal.selection, shift: { x: drag.dx, y: drag.dy }, ...(data ? { data } : {}) });
    if (!selected) continue;
    const b = inflate(drag ? { ...item.bounds, x: item.bounds.x + drag.dx, y: item.bounds.y + drag.dy } : item.bounds, 3 * px);
    g.strokeStyle = pal.selection;
    g.lineWidth = px;
    g.setLineDash([4 * px, 3 * px]);
    g.strokeRect(b.x, b.y, b.w, b.h);
    g.setLineDash([]);
  }
}

/** Instrumentos virtuais (9.2), por cima de tudo; o selecionado arrastado leva só o mostrador. */
function drawInstruments(g: CanvasRenderingContext2D, s: EditorState, items: readonly InstrumentItem[], pal: Palette, k: number, quantities: QuantitySettings, read?: FrameReader, arrows = false): void {
  const { drag, instrument: ghost } = s.overlay;
  const px = 1 / k;
  const selectedBox = (r: Rect) => {
    const b = inflate(r, 3 * px);
    g.strokeStyle = pal.selection;
    g.lineWidth = px;
    g.setLineDash([4 * px, 3 * px]);
    g.strokeRect(b.x, b.y, b.w, b.h);
    g.setLineDash([]);
  };
  for (const item of items) {
    if (ghost?.ident === item.ident) continue;
    const selected = s.selection.has(item.ident);
    const text = instrumentText(item, quantities, read);
    const moved = selected && drag && !drag.copy ? { x: drag.dx, y: drag.dy } : undefined;
    if (arrows) drawReferenceArrow(g, item, k);
    drawInstrument(g, item, { text, k, ...(selected && !drag ? { lit: pal.selection } : {}), ...(moved ? { shift: moved } : {}) });
    if (selected && drag?.copy) drawInstrument(g, item, { text, k, lit: pal.selection, shift: { x: drag.dx, y: drag.dy } });
    if (selected) selectedBox(drag ? { ...item.bounds, x: item.bounds.x + drag.dx, y: item.bounds.y + drag.dy } : item.bounds);
  }
  if (ghost) {
    const item = instrumentItem(ghost.object, s.scene.ends);
    drawInstrument(g, item, { text: instrumentText(item, quantities, read), k, lit: pal.selection, ...(ghost.loose ? { loose: ghost.loose } : {}) });
  }
}

export function paint(g: CanvasRenderingContext2D, s: EditorState, opts: PaintOptions): void {
  const pal = opts.palette ?? LIGHT_PALETTE;
  const { view, size, sheet } = s;
  const k = view.zoom * opts.dpr;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = pal.workspace;
  g.fillRect(0, 0, size.width * opts.dpr, size.height * opts.dpr);
  g.setTransform(k, 0, 0, k, -view.x * k, -view.y * k);
  const px = 1 / k;
  const visible = visibleRect(view, size);

  g.fillStyle = pal.sheet;
  g.fillRect(sheet.x, sheet.y, sheet.w, sheet.h);
  if (opts.sheetEdge !== false) {
    g.strokeStyle = pal.sheetEdge;
    g.lineWidth = px;
    g.strokeRect(sheet.x, sheet.y, sheet.w, sheet.h);
  }
  if (opts.grid && intersects(visible, sheet)) drawGrid(g, clip(visible, sheet), opts.grid, k, pal.grid, opts.gridStyle);
  // Quadro de desenho (6.2) sobre a folha, sob os objetos.
  const frameLayer = s.scene.layers.get(FRAME_LAYER);
  if (frameLayer?.visible !== false) {
    const frameColor = frameLayer?.color ?? pal.symbol;
    if (s.frame?.layout) paintFrame(g, s.frame.layout.picture, k, frameColor);
    if (s.frame?.scene) paintScene(g, s.frame.scene, frameColor, k, true);
  }

  const { drag, lines: edited, junctions: movedJunctions } = s.overlay;
  const scene = s.scene;
  const followers = s.overlay.followers;
  const moving = (ident: string) => (s.selection.has(ident) || followers?.has(ident) === true) && drag !== undefined && !drag.copy;
  g.lineJoin = 'round';
  const placed: PlacedItem[] = [];
  const junctions: JunctionItem[] = [];
  const instruments: InstrumentItem[] = [];
  const diagrams: DiagramItem[] = [];
  for (const item of scene.items) {
    if (scene.hidden.has(item.ident)) continue;
    if (item.kind === 'junction') junctions.push(item);
    else if (item.kind === 'instrument') instruments.push(item);
    else if (item.kind === 'diagram') diagrams.push(item);
    else if (item.kind !== 'line') placed.push(item);
  }
  const replaced = s.overlay.replaced;
  const shownLabels = opts.connectorLabels ?? 'all';
  const designations = opts.designations !== false;
  const sim = opts.simulation;
  const labelsOf = (ident: string) => shownLabels === 'all' || (shownLabels === 'selected' && s.selection.has(ident));
  const links = { focusColor: pal.selection, ...(s.linkFocus ? { linkFocus: s.linkFocus } : {}), ...(s.overlay.link ? { linkDrag: s.overlay.link } : {}) };
  const fontLook: ItemLook = {
    ...(opts.font ? { font: opts.font } : {}),
    ...(opts.connectorFont ? { connectorFont: opts.connectorFont } : {}),
    ...(opts.linkFont ? { linkFont: opts.linkFont } : {}),
    ...(opts.designationFrames ? { designationFrames: opts.designationFrames } : {}),
    ...(opts.relabel ? { relabel: opts.relabel } : {}),
    ...(opts.contactNumbers === false ? { contactNumbers: false } : {}),
  };
  const mechanical = mechanicalContacts(scene);
  if (mechanical.size) fontLook.mechanical = mechanical;
  const decorations = decorationsOf(scene);
  if (decorations.size) fontLook.decorations = decorations;
  if (opts.openAsClosed && !sim) fontLook.openAsClosed = true;
  const drawPlaced = (item: PlacedItem) => {
    if (!intersects(inflate(item.bounds, 1), visible) || moving(item.ident) || replaced?.has(item.ident)) return;
    const lit = s.selection.has(item.ident) && !drag;
    drawItem(g, item, scene, lit ? pal.selection : (layerDef(scene, item.object)?.color ?? pal.symbol), k, { own: !lit, labels: labelsOf(item.ident), designations, linkFrames: !!opts.linkFrames, ...links, ...fontLook, ...(sim ? { simulation: sim } : {}), ...(opts.symbolView ? { view: opts.symbolView } : {}), ...(opts.symbolPalette ? { symbolPalette: opts.symbolPalette } : {}) });
  };
  // Elementos no plano de fundo (5.11) antes das linhas e dos símbolos.
  const behind = (i: PlacedItem) => i.kind === 'component' && (i.object.zLocation ?? 0) < 0;
  for (const item of placed) if (behind(item)) drawPlaced(item);
  drawDiagrams(g, s, diagrams, pal, k, visible, opts.diagrams);
  const jumps = opts.lineJumps ? lineJumps(scene) : undefined;
  for (const item of scene.items) {
    if (item.kind !== 'line' || scene.hidden.has(item.ident) || edited?.has(item.ident) || !intersects(inflate(item.bounds, 1), visible)) continue;
    const lit = s.selection.has(item.ident) && !drag ? pal.selection : undefined;
    const state = sim?.lineColor(item);
    drawLine(g, item, lit, layerDef(scene, item.object)?.color ?? pal.symbol, k, state, lineLook(scene, item), jumps?.get(item.ident));
    const flow = sim?.flow?.(item);
    if (!flow) continue;
    if (flow.phase !== undefined) drawBelt(g, item.points, flow.phase, k);
    if (sim?.flowArrows) drawFlowArrows(g, item.points, flow.dir, lit ?? state ?? (item.object.look?.color ? argbToCss(item.object.look.color) : pal.symbol));
  }
  if (edited) for (const points of edited.values()) drawPolyline(g, points, pal.selection, k);
  for (const item of placed) if (!behind(item)) drawPlaced(item);
  for (const j of junctions) {
    const at = movedJunctions?.get(j.ident) ?? (moving(j.ident) && drag ? { x: j.at.x + drag.dx, y: j.at.y + drag.dy } : j.at);
    drawJunction(g, at, j.lines.length, s.selection.has(j.ident) ? pal.selection : pal.symbol, k);
    if (s.selection.has(j.ident)) {
      g.strokeStyle = pal.selection;
      g.lineWidth = px;
      g.setLineDash([2 * px, 2 * px]);
      g.strokeRect(at.x - 3, at.y - 3, 6, 6);
      g.setLineDash([]);
    }
  }
  if (movedJunctions) for (const [id, at] of movedJunctions) if (!scene.byIdent.has(id)) drawJunction(g, at, 3, pal.selection, k);
  if (sim?.labels?.length) drawValueLabels(g, sim.labels, visible);
  for (const n of sim?.notes ?? []) {
    g.fillStyle = n.color;
    g.font = 'bold 9px Arial, sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(n.text, n.at.x, n.at.y);
  }
  drawInstruments(g, s, instruments, pal, k, opts.quantities ?? DEFAULT_QUANTITIES, sim?.read, opts.referenceArrows === true);
  if (opts.warnings?.size) drawWarnings(g, scene, opts.warnings, px, visible);
  if (opts.pathNumbers) drawPathNumbers(g, scene, opts.pathNumbers, pal.symbol);

  g.save();
  if (drag) g.translate(drag.dx, drag.dy);
  for (const original of placed) {
    if (drag && followers?.has(original.ident)) drawItem(g, original, scene, pal.symbol, k, { own: true, designations });
    if (!s.selection.has(original.ident)) continue;
    const item = replaced?.get(original.ident) ?? original;
    if (drag || item !== original) drawItem(g, item, scene, pal.selection, k, { designations });
    const r = inflate(item.bounds, 3 * px);
    g.strokeStyle = pal.selection;
    g.lineWidth = px;
    g.setLineDash([4 * px, 3 * px]);
    g.strokeRect(r.x, r.y, r.w, r.h);
  }
  g.restore();
  g.setLineDash([]);

  if (s.insert) {
    g.save();
    g.globalAlpha = 0.55;
    if (s.insert.kind === 'class') {
      g.transform(...s.insert.matrix);
      drawSymbol(g, s.insert.symbol, { color: pal.selection, pixelsPerUnit: k });
    } else {
      g.translate(s.insert.dx, s.insert.dy);
      paintScene(g, s.insert.scene, pal.selection, k);
    }
    g.restore();
  }

  const { wire, target, guides } = s.overlay;
  if (guides?.length) {
    g.strokeStyle = pal.guide;
    g.lineWidth = px;
    g.setLineDash([4 * px, 3 * px]);
    g.beginPath();
    for (const [a, b] of guides) {
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
    }
    g.stroke();
    g.setLineDash([]);
  }
  if (wire) drawPolyline(g, wire, pal.selection, k);
  const { shape, handles } = s.overlay;
  if (shape) drawSymbol(g, { width: 0, height: 0, layers: [{ id: 'preview', shapes: [shape] }], connectors: [], displays: [], rest: {} }, { color: pal.selection, pixelsPerUnit: k });
  if (handles?.length) {
    const h = HANDLE_PX * px * opts.dpr;
    g.fillStyle = pal.sheet;
    g.strokeStyle = pal.selection;
    g.lineWidth = px;
    g.setLineDash([]);
    for (const p of handles) {
      g.fillRect(p.x - h / 2, p.y - h / 2, h, h);
      g.strokeRect(p.x - h / 2, p.y - h / 2, h, h);
    }
  }
  const radius = s.overlay.snapRadius;
  if (radius) {
    g.strokeStyle = pal.guide;
    g.lineWidth = px;
    g.setLineDash([3 * px, 3 * px]);
    g.beginPath();
    g.arc(radius.at.x, radius.at.y, radius.r, 0, 2 * Math.PI);
    g.stroke();
    g.setLineDash([]);
  }
  if (target) {
    g.strokeStyle = target.ok ? pal.selection : pal.blocked;
    g.lineWidth = 2 * px;
    g.beginPath();
    const { x, y } = target.at;
    const r = SNAP_MARK_PX * px * opts.dpr;
    // Marca do encaixe de objeto (5.10): quadrado na extremidade, triângulo no meio, X na interseção, círculo no centro.
    switch (target.snap) {
      case 'end':
        g.rect(x - r, y - r, 2 * r, 2 * r);
        break;
      case 'middle':
        g.moveTo(x, y - r);
        g.lineTo(x + r, y + r);
        g.lineTo(x - r, y + r);
        g.closePath();
        break;
      case 'intersection':
        g.moveTo(x - r, y - r);
        g.lineTo(x + r, y + r);
        g.moveTo(x - r, y + r);
        g.lineTo(x + r, y - r);
        break;
      case 'center':
        g.arc(x, y, r, 0, 2 * Math.PI);
        g.moveTo(x - r / 2, y);
        g.lineTo(x + r / 2, y);
        g.moveTo(x, y - r / 2);
        g.lineTo(x, y + r / 2);
        break;
      default:
        g.arc(x, y, TARGET_R, 0, 2 * Math.PI);
    }
    g.stroke();
  }

  const rubber = s.overlay.rubber;
  if (rubber) {
    g.fillStyle = pal.rubberFill;
    g.fillRect(rubber.x, rubber.y, rubber.w, rubber.h);
    g.strokeStyle = pal.rubber;
    g.lineWidth = px;
    g.setLineDash([4 * px, 3 * px]);
    g.strokeRect(rubber.x, rubber.y, rubber.w, rubber.h);
    g.setLineDash([]);
  }

  const moved = s.overlay.link;
  const dragged = moved ? scene.components.get(moved.ident)?.connectors.find((c) => c.key === moved.key)?.link : undefined;
  if (moved && dragged) {
    const b = dragged.bounds;
    drawLinkLabel(g, { ...dragged, bounds: { ...b, x: b.x + moved.dx, y: b.y + moved.dy } }, pal.selection, !!opts.linkFrames);
  }

  const label = s.overlay.label;
  if (label) {
    const size = LABEL_PX * px * opts.dpr;
    g.font = `${size}px Segoe UI, Arial, sans-serif`;
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    const x = label.at.x + LABEL_PX * px * opts.dpr;
    const y = label.at.y - (LABEL_PX / 2) * px * opts.dpr;
    const w = g.measureText(label.text).width;
    g.fillStyle = 'rgba(255, 255, 255, 0.85)';
    g.fillRect(x - 2 * px, y - size - px, w + 4 * px, size + 3 * px);
    g.fillStyle = pal.guide;
    g.fillText(label.text, x, y);
  }
}
