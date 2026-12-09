/**
 * Arquivo de símbolo avulso (19.1, D156): um símbolo de elementos gráficos
 * num XML próprio, raiz `sfd-symbol`. Exporta os elementos gráficos
 * escolhidos e os insere de volta como um grupo. Lê também, para migração,
 * um arquivo do usuário cuja raiz siga a regra das raízes da referência e
 * traga um elemento `symbol` com camadas.
 */
import { type CircuitObject, type ComponentObject, looksLikeReferenceRoot, parseXml, writeXml, type XmlElement } from '@sf/document';
import { graphicSymbolXml, type Shape, symbolFromXml, type SymbolDef } from '@sf/symbols';
import { createGraphic, graphicShape, moveShape, shapeBounds } from './graphic.ts';

export const SYMBOL_FILE_ROOT = 'sfd-symbol';
export const SYMBOL_FILE_EXTENSION = '.sfdy';
export const SYMBOL_FILE_KEY = '@simbolo';

/** Elementos dos componentes gráficos em coordenadas da página (sem giro; a escala do objeto vale). */
export function graphicsShapes(objects: readonly ComponentObject[]): Shape[] {
  const out: Shape[] = [];
  for (const o of objects) {
    const s = graphicShape(o);
    if (!s) continue;
    const b = shapeBounds(s);
    const sx = b.w > 0 ? o.width / b.w : 1;
    const sy = b.h > 0 ? o.height / b.h : 1;
    out.push(moveShape(Math.abs(sx - 1) < 1e-6 && Math.abs(sy - 1) < 1e-6 ? s : scaleShape(s, sx, sy), o.x1, o.y1));
  }
  return out;
}

function scaleShape(s: Shape, sx: number, sy: number): Shape {
  switch (s.kind) {
    case 'line':
      return { ...s, x1: s.x1 * sx, y1: s.y1 * sy, x2: s.x2 * sx, y2: s.y2 * sy };
    case 'polyline':
    case 'dimension':
      return { ...s, points: s.points.map((v, i) => v * (i % 2 ? sy : sx)) };
    case 'rect':
    case 'image':
      return { ...s, x: s.x * sx, y: s.y * sy, w: s.w * sx, h: s.h * sy };
    case 'circle':
      return sx === sy ? { ...s, cx: s.cx * sx, cy: s.cy * sy, r: s.r * sx } : { kind: 'ellipse', cx: s.cx * sx, cy: s.cy * sy, rx: s.r * sx, ry: s.r * sy, ...style(s) };
    case 'ellipse':
      return { ...s, cx: s.cx * sx, cy: s.cy * sy, rx: s.rx * sx, ry: s.ry * sy };
    case 'arc':
      return { ...s, cx: s.cx * sx, cy: s.cy * sy, r: s.r * sx, ry: (s.ry ?? s.r) * sy };
    case 'text':
      return { ...s, x: s.x * sx, y: s.y * sy };
  }
}

/** Traço e preenchimento de um círculo, para a elipse que o substitui. */
function style(s: Extract<Shape, { kind: 'circle' }>): Partial<Extract<Shape, { kind: 'ellipse' }>> {
  const { kind: _k, cx: _x, cy: _y, r: _r, ...rest } = s;
  return rest as Partial<Extract<Shape, { kind: 'ellipse' }>>;
}

/** Texto do arquivo: o símbolo com a origem no canto de cima à esquerda dos elementos. */
export function symbolFileText(shapes: readonly Shape[]): string {
  if (!shapes.length) throw new Error('nenhum elemento gráfico');
  const boxes = shapes.map(shapeBounds);
  const x0 = Math.min(...boxes.map((b) => b.x));
  const y0 = Math.min(...boxes.map((b) => b.y));
  const w = Math.max(...boxes.map((b) => b.x + b.w)) - x0;
  const h = Math.max(...boxes.map((b) => b.y + b.h)) - y0;
  const symbol = graphicSymbolXml(w, h, shapes.map((s) => moveShape(s, -x0, -y0))) as XmlElement;
  return writeXml({ name: SYMBOL_FILE_ROOT, attrs: [['version', '1']], children: [symbol] } as unknown as XmlElement);
}

/** Lê o arquivo: o símbolo, ou o motivo de não ser um arquivo de símbolo. */
export function readSymbolFile(text: string): SymbolDef | string {
  let root: XmlElement;
  try {
    root = parseXml(text);
  } catch {
    return 'O arquivo não é XML.';
  }
  const own = root.name === SYMBOL_FILE_ROOT || root.name === 'symbol' || looksLikeReferenceRoot(root.name);
  const e = root.name === 'symbol' ? root : root.children.find((c): c is XmlElement => typeof c === 'object' && 'name' in c && c.name === 'symbol');
  if (!own || !e) return 'O arquivo não traz um símbolo.';
  const def = symbolFromXml(e);
  return def.layers.some((l) => l.shapes.length) ? def : 'O símbolo não tem elementos gráficos.';
}

/** Objetos do símbolo na página, com o canto em `at`: um elemento gráfico por elemento. */
export function symbolFileObjects(def: SymbolDef, at: { x: number; y: number }, ident: () => string): CircuitObject[] {
  return def.layers.flatMap((l) => l.shapes.filter((s) => s.kind !== 'text' || s.text.trim()).map((s) => createGraphic(ident(), moveShape(s, at.x, at.y))));
}
