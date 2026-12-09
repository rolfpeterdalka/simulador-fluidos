/**
 * Polilinhas das ligações (5.2, 5.5): pontos absolutos na página, do
 * conector con1 ao con2. Linhas ortogonais têm só segmentos horizontais e
 * verticais; uma ligação reta pode ter um segmento inclinado, que as
 * operações daqui deixam como está.
 */
import type { Direction } from '@sf/symbols';
import { type Point, snap } from '../geometry.ts';

export type Axis = 'h' | 'v';

const EPS = 1e-6;

export const VECTOR: Record<Direction, Point> = { n: { x: 0, y: -1 }, s: { x: 0, y: 1 }, e: { x: 1, y: 0 }, w: { x: -1, y: 0 } };

export const same = (a: Point, b: Point): boolean => Math.abs(a.x - b.x) < EPS && Math.abs(a.y - b.y) < EPS;

/** Eixo do segmento; ausente se for inclinado ou de comprimento zero. */
export function axisOf(a: Point, b: Point): Axis | undefined {
  if (same(a, b)) return undefined;
  if (Math.abs(a.y - b.y) < EPS) return 'h';
  if (Math.abs(a.x - b.x) < EPS) return 'v';
  return undefined;
}

/** Sentido do segmento de a para b, se ortogonal. */
export function directionOf(a: Point, b: Point): Direction | undefined {
  const axis = axisOf(a, b);
  if (axis === 'h') return b.x > a.x ? 'e' : 'w';
  if (axis === 'v') return b.y > a.y ? 's' : 'n';
  return undefined;
}

const collinear = (a: Point, b: Point, c: Point) => Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) < EPS;

/** Sem pontos repetidos nem vértices no meio de uma reta (inclusive idas e voltas). */
export function simplify(points: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && same(last, p)) continue;
    while (out.length >= 2 && collinear(out[out.length - 2] as Point, out[out.length - 1] as Point, p)) out.pop();
    out.push({ x: p.x, y: p.y });
  }
  return out;
}

export function length(points: readonly Point[]): number {
  let s = 0;
  for (let i = 1; i < points.length; i++) s += Math.hypot((points[i] as Point).x - (points[i - 1] as Point).x, (points[i] as Point).y - (points[i - 1] as Point).y);
  return s;
}

export function nearestOnSegment(p: Point, a: Point, b: Point): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return { x: a.x + t * dx, y: a.y + t * dy };
}

export interface SegmentHit {
  /** Segmento entre os vértices index e index + 1. */
  index: number;
  /** Ponto do segmento mais perto do mouse. */
  at: Point;
  distance: number;
}

/** Segmento mais próximo do ponto, dentro da tolerância. */
export function segmentAt(points: readonly Point[], p: Point, tolerance: number): SegmentHit | undefined {
  let best: SegmentHit | undefined;
  for (let i = 0; i + 1 < points.length; i++) {
    const at = nearestOnSegment(p, points[i] as Point, points[i + 1] as Point);
    const distance = Math.hypot(at.x - p.x, at.y - p.y);
    if (distance <= tolerance && (!best || distance < best.distance)) best = { index: i, at, distance };
  }
  return best;
}

/** Ponto do segmento na grade mais perto de p (para derivações em T). */
export function snapOnSegment(p: Point, a: Point, b: Point, grid: number): Point {
  const axis = axisOf(a, b);
  if (!axis) return nearestOnSegment(p, a, b);
  const clamp = (v: number, u: number, w: number) => Math.max(Math.min(u, w), Math.min(Math.max(u, w), v));
  return axis === 'h' ? { x: clamp(snap(p.x, grid), a.x, b.x), y: a.y } : { x: a.x, y: clamp(snap(p.y, grid), a.y, b.y) };
}

/** Ponto deslocado perpendicularmente ao eixo. */
export function shift(p: Point, axis: Axis, d: number): Point {
  return axis === 'h' ? { x: p.x, y: p.y + d } : { x: p.x + d, y: p.y };
}

/**
 * Desloca os vértices marcados perpendicularmente ao eixo (5.5). Uma ponta
 * marcada mas presa (conector ou derivação que não se move) ganha um
 * vértice repetido, que fica, para a linha não abrir.
 */
export function shiftVertices(points: readonly Point[], marked: ReadonlySet<number>, axis: Axis, d: number, ends: { start: boolean; end: boolean }): Point[] {
  const pts = points.map((p, i) => (marked.has(i) ? shift(p, axis, d) : { ...p }));
  const last = points.length - 1;
  if (marked.has(last) && !ends.end) pts.push({ ...(points[last] as Point) });
  if (marked.has(0) && !ends.start) pts.unshift({ ...(points[0] as Point) });
  return simplify(pts);
}

/** Move um segmento na perpendicular, mantendo as duas pontas da linha (5.5). */
export function moveSegment(points: readonly Point[], index: number, d: number): Point[] {
  const axis = axisOf(points[index] as Point, points[index + 1] as Point);
  if (!axis || d === 0) return [...points];
  return shiftVertices(points, new Set([index, index + 1]), axis, d, { start: false, end: false });
}

/**
 * A ponta inicial vai para `to` e a linha continua ortogonal: o vértice
 * seguinte acompanha no eixo do primeiro segmento. Um segmento único que
 * deixa de estar alinhado vira um Z com o meio na grade.
 */
export function followStart(points: readonly Point[], to: Point, grid: number): Point[] {
  const from = points[0];
  if (!from || same(from, to)) return points.map((p) => ({ ...p }));
  if (points.length === 1) return [{ ...to }];
  const next = points[1] as Point;
  const axis = axisOf(from, next);
  if (points.length === 2) {
    if (!axis || axisOf(to, next) || same(to, next)) return [{ ...to }, { ...next }];
    if (axis === 'h') {
      const x = snap((to.x + next.x) / 2, grid);
      return simplify([to, { x, y: to.y }, { x, y: next.y }, next]);
    }
    const y = snap((to.y + next.y) / 2, grid);
    return simplify([to, { x: to.x, y }, { x: next.x, y }, next]);
  }
  const pts = points.map((p) => ({ ...p }));
  pts[0] = { ...to };
  if (axis === 'h') pts[1] = { x: next.x, y: to.y };
  else if (axis === 'v') pts[1] = { x: to.x, y: next.y };
  return simplify(pts);
}

export function followEnd(points: readonly Point[], to: Point, grid: number): Point[] {
  return followStart([...points].reverse(), to, grid).reverse();
}

/** Pontos relativos ao primeiro, como no arquivo (19.3). */
export function relative(points: readonly Point[]): Point[] {
  const o = points[0] ?? { x: 0, y: 0 };
  const clean = (v: number) => Math.round(v * 1e6) / 1e6 + 0;
  return points.map((p) => ({ x: clean(p.x - o.x), y: clean(p.y - o.y) }));
}
