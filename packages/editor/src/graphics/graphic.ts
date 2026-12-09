/**
 * Elementos gráficos (5.11): linha, retângulo, círculo, elipse, polilinha e
 * imagem. Cada um é um componente sem classe com o símbolo embutido (D98):
 * uma camada com um elemento de 19.4, em coordenadas do símbolo (origem no
 * canto do retângulo envolvente do elemento). Mover, girar, espelhar,
 * escalar, agrupar, copiar e excluir são os dos componentes.
 */
import type { ComponentObject, XmlElement } from '@sf/document';
import { type Cap, type Dash, dimensionLayout, dimensionPoints, graphicSymbolXml, type Shape, symbolFromXml, type SymbolDef } from '@sf/symbols';
import type { Point, Rect } from '../geometry.ts';

/** Elementos que os comandos de desenho criam. */
export type GraphicKind = 'line' | 'rect' | 'circle' | 'ellipse' | 'polyline' | 'image';

/** Atributos de traço da faixa (5.11): valem para os próximos elementos. */
export interface StrokeStyle {
  /** CSS; ausente usa a cor dos símbolos. */
  color?: string;
  /** Espessura em unidades de 0,25 mm. */
  width: number;
  dash?: Dash;
  /** Pontas de linhas e polilinhas abertas. */
  start?: Cap;
  end?: Cap;
}

export const DEFAULT_STROKE: StrokeStyle = { width: 1 };

const parsed = new WeakMap<XmlElement, SymbolDef>();

/** Símbolo de um elemento gráfico ou de `symbol-graphics`, lido uma vez. */
export function xmlSymbol(e: XmlElement): SymbolDef {
  let s = parsed.get(e);
  if (!s) {
    s = symbolFromXml(e);
    parsed.set(e, s);
  }
  return s;
}

/** O elemento de um componente gráfico, em coordenadas do símbolo. */
export function graphicShape(o: ComponentObject): Shape | undefined {
  return o.graphic ? xmlSymbol(o.graphic).layers[0]?.shapes[0] : undefined;
}

/** Retângulo envolvente do desenho (sem a espessura do traço); arcos usam a elipse inteira. */
export function shapeBounds(s: Shape): Rect {
  const box = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) });
  switch (s.kind) {
    case 'line':
      return box(s.x1, s.y1, s.x2, s.y2);
    case 'polyline': {
      const xs = s.points.filter((_, i) => i % 2 === 0);
      const ys = s.points.filter((_, i) => i % 2 === 1);
      return box(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
    }
    case 'rect':
    case 'image':
      return box(s.x, s.y, s.x + s.w, s.y + s.h);
    case 'circle':
      return box(s.cx - s.r, s.cy - s.r, s.cx + s.r, s.cy + s.r);
    case 'ellipse':
      return box(s.cx - s.rx, s.cy - s.ry, s.cx + s.rx, s.cy + s.ry);
    case 'arc': {
      const ry = s.ry ?? s.r;
      return box(s.cx - s.r, s.cy - ry, s.cx + s.r, s.cy + ry);
    }
    case 'text':
      return { x: s.x, y: s.y, w: 0, h: 0 };
    case 'dimension': {
      const pts = dimensionPoints(s);
      return box(Math.min(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.y)));
    }
  }
}

/** Elemento deslocado de (dx, dy). */
export function moveShape(s: Shape, dx: number, dy: number): Shape {
  switch (s.kind) {
    case 'line':
      return { ...s, x1: s.x1 + dx, y1: s.y1 + dy, x2: s.x2 + dx, y2: s.y2 + dy };
    case 'polyline':
      return { ...s, points: s.points.map((v, i) => v + (i % 2 ? dy : dx)) };
    case 'rect':
    case 'image':
    case 'text':
      return { ...s, x: s.x + dx, y: s.y + dy };
    case 'circle':
    case 'ellipse':
    case 'arc':
      return { ...s, cx: s.cx + dx, cy: s.cy + dy };
    case 'dimension':
      return { ...s, points: s.points.map((v, i) => v + (i % 2 ? dy : dx)) };
  }
}

/** Retângulo e elementos com a origem no canto; o tamanho é o do símbolo. */
function normalized(shape: Shape): { at: Rect; local: Shape } {
  const at = shapeBounds(shape);
  return { at, local: moveShape(shape, -at.x, -at.y) };
}

/** Símbolo embutido de um elemento em coordenadas do símbolo, com o tamanho dado. */
export function graphicXml(local: Shape, width: number, height: number): XmlElement {
  return graphicSymbolXml(width, height, [local]) as XmlElement;
}

/** Componente novo de um elemento desenhado na página (coordenadas da página). */
export function createGraphic(ident: string, shape: Shape): ComponentObject {
  const { at, local } = normalized(shape);
  return {
    kind: 'component',
    ident,
    x1: at.x,
    y1: at.y,
    width: at.w,
    height: at.h,
    parameters: [],
    consts: [],
    outputs: [],
    connectors: [],
    states: [],
    userData: [],
    extraChildren: [],
    extra: [],
    graphic: graphicXml(local, at.w, at.h),
  };
}

/** Elementos que têm pontas (linhas e polilinhas abertas). */
export const hasCaps = (s: Shape): boolean => s.kind === 'line' || (s.kind === 'polyline' && !s.closed);

/** Elemento com os atributos de traço dados; as pontas só nas linhas abertas. */
export function withStroke(s: Shape, st: Partial<StrokeStyle>): Shape {
  const out: Record<string, unknown> = { ...s };
  const set = (key: string, v: unknown) => {
    if (v === undefined) delete out[key];
    else out[key] = v;
  };
  if ('color' in st) set('color', st.color);
  if ('width' in st) set('width', st.width === 1 ? undefined : st.width);
  if ('dash' in st) set('dash', st.dash);
  if (hasCaps(s)) {
    if ('start' in st) set('start', st.start);
    if ('end' in st) set('end', st.end);
  }
  return out as unknown as Shape;
}

/** Traço de um elemento, para a faixa e os diálogos. */
export function strokeOf(s: Shape): StrokeStyle {
  const caps = hasCaps(s) ? (s as { start?: Cap; end?: Cap }) : {};
  return {
    width: s.width ?? 1,
    ...(s.color ? { color: s.color } : {}),
    ...(s.dash ? { dash: s.dash } : {}),
    ...(caps.start ? { start: caps.start } : {}),
    ...(caps.end ? { end: caps.end } : {}),
  };
}

/** Pode ser preenchido: retângulo, círculo, elipse, polilinha fechada, setor ou segmento. */
export const fillable = (s: Shape): boolean =>
  s.kind === 'rect' || s.kind === 'circle' || s.kind === 'ellipse' || (s.kind === 'polyline' && !!s.closed) || (s.kind === 'arc' && !!s.closure);

/** O mesmo desenho, sem preenchimento. */
export function withoutFill(s: Shape): Shape {
  const out = { ...s };
  delete out.fill;
  delete out.hatch;
  delete out.hatchFollow;
  return out;
}

/** Distância do ponto ao segmento AB. */
export function segmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Pontos de uma lista "x, y, x, y...". */
export function pairs(points: readonly number[]): Point[] {
  const out: Point[] = [];
  for (let i = 0; i + 1 < points.length; i += 2) out.push({ x: points[i] as number, y: points[i + 1] as number });
  return out;
}

function insidePolygon(p: Point, poly: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i] as Point;
    const b = poly[j] as Point;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Ângulo de 19.4 (graus, anti-horário com y para cima) do ponto na elipse de raios (rx, ry). */
function ellipseAngle(p: Point, cx: number, cy: number, rx: number, ry: number): number {
  const a = (Math.atan2(-(p.y - cy) / (ry || 1), (p.x - cx) / (rx || 1)) * 180) / Math.PI;
  return (a + 360) % 360;
}

/** O ângulo está no arco de `start` a `end`, no sentido anti-horário. */
export function inArc(angle: number, start: number, end: number): boolean {
  if (Math.abs(end - start) >= 360) return true;
  const span = (((end - start) % 360) + 360) % 360;
  const rel = (((angle - start) % 360) + 360) % 360;
  return rel <= span;
}

/**
 * O ponto (coordenadas do símbolo) acerta o elemento: perto do traço, ou
 * dentro dele quando preenchido; imagens em toda a área.
 */
export function shapeHit(s: Shape, p: Point, tol: number): boolean {
  const t = tol + (s.width ?? 1) / 2;
  const filled = s.fill !== undefined;
  switch (s.kind) {
    case 'line':
      return segmentDistance(p, { x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }) <= t;
    case 'polyline': {
      const pts = pairs(s.points);
      if (s.closed && pts.length > 2) {
        if (filled && insidePolygon(p, pts)) return true;
        pts.push(pts[0] as Point);
      }
      return pts.some((a, i) => i > 0 && segmentDistance(p, pts[i - 1] as Point, a) <= t);
    }
    case 'rect': {
      const corners = [
        { x: s.x, y: s.y },
        { x: s.x + s.w, y: s.y },
        { x: s.x + s.w, y: s.y + s.h },
        { x: s.x, y: s.y + s.h },
      ];
      if (filled && insidePolygon(p, corners)) return true;
      return corners.some((a, i) => segmentDistance(p, a, corners[(i + 1) % 4] as Point) <= t);
    }
    case 'image':
      return p.x >= s.x - tol && p.x <= s.x + s.w + tol && p.y >= s.y - tol && p.y <= s.y + s.h + tol;
    case 'circle':
    case 'ellipse':
    case 'arc': {
      const rx = s.kind === 'circle' ? s.r : s.kind === 'ellipse' ? s.rx : s.r;
      const ry = s.kind === 'circle' ? s.r : s.kind === 'ellipse' ? s.ry : (s.ry ?? s.r);
      const k = Math.hypot((p.x - s.cx) / (rx || 1), (p.y - s.cy) / (ry || 1));
      const edge = Math.abs(k - 1) * Math.min(rx, ry) <= t;
      if (s.kind !== 'arc') return edge || (filled && k <= 1);
      const along = inArc(ellipseAngle(p, s.cx, s.cy, rx, ry), s.start, s.end);
      return along && (edge || (!!s.closure && filled && k <= 1));
    }
    case 'text':
      return false;
    case 'dimension': {
      const l = dimensionLayout(s);
      if (l.segments.some(([a, b]) => segmentDistance(p, a, b) <= t)) return true;
      if (l.arc && Math.abs(Math.hypot(p.x - l.arc.cx, p.y - l.arc.cy) - l.arc.r) <= t) {
        const a = Math.atan2(p.y - l.arc.cy, p.x - l.arc.cx);
        const rel = (((a - l.arc.from) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        if (rel <= l.arc.to - l.arc.from) return true;
      }
      const q = dimensionPoints(s).slice(-4);
      return insidePolygon(p, [q[0], q[1], q[3], q[2]] as Point[]);
    }
  }
}
