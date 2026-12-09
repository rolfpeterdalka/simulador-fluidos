/**
 * Encaixes de objeto para o desenho de elementos gráficos (5.10): cada um
 * liga e desliga. Perto do mouse, vale o ponto notável mais próximo entre
 * conectores, extremidades, pontos médios, centros e interseções dos
 * elementos gráficos; sem nenhum dentro do raio, a grade (se ligada).
 */
import type { Shape } from '@sf/symbols';
import { apply, type Matrix, type Point, snap } from '../geometry.ts';
import { pairs } from '../graphics/graphic.ts';
import { connectorAt } from '../hit.ts';
import type { Scene } from '../scene.ts';

export type SnapKind = 'end' | 'middle' | 'intersection' | 'center' | 'grid' | 'connector';

export type SnapSettings = Record<SnapKind, boolean>;

export const SNAP_KINDS: readonly SnapKind[] = ['end', 'middle', 'intersection', 'center', 'grid', 'connector'];

export const DEFAULT_SNAPS: SnapSettings = { end: true, middle: true, intersection: true, center: true, grid: true, connector: true };

export interface SnapResult {
  at: Point;
  /** Encaixe usado; ausente, o ponto livre. */
  kind?: SnapKind;
}

type Segment = readonly [Point, Point];

interface Features {
  ends: Point[];
  middles: Point[];
  centers: Point[];
  segments: Segment[];
}

/** Pontos notáveis e segmentos de um elemento gráfico, em unidades da página. */
function features(shape: Shape, m: Matrix, out: Features): void {
  const at = (x: number, y: number) => apply(m, { x, y });
  const chain = (pts: Point[], closed: boolean) => {
    const page = pts.map((p) => apply(m, p));
    out.ends.push(...page);
    const n = closed ? page.length : page.length - 1;
    for (let i = 0; i < n; i++) {
      const a = page[i] as Point;
      const b = page[(i + 1) % page.length] as Point;
      out.middles.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      out.segments.push([a, b]);
    }
  };
  switch (shape.kind) {
    case 'line':
      chain(
        [
          { x: shape.x1, y: shape.y1 },
          { x: shape.x2, y: shape.y2 },
        ],
        false,
      );
      return;
    case 'polyline':
      chain(pairs(shape.points), !!shape.closed);
      return;
    case 'rect':
    case 'image': {
      const { x, y, w, h } = shape;
      chain(
        [
          { x, y },
          { x: x + w, y },
          { x: x + w, y: y + h },
          { x, y: y + h },
        ],
        true,
      );
      out.centers.push(at(x + w / 2, y + h / 2));
      return;
    }
    case 'circle':
      out.centers.push(at(shape.cx, shape.cy));
      out.ends.push(at(shape.cx + shape.r, shape.cy), at(shape.cx - shape.r, shape.cy), at(shape.cx, shape.cy + shape.r), at(shape.cx, shape.cy - shape.r));
      return;
    case 'ellipse':
      out.centers.push(at(shape.cx, shape.cy));
      out.ends.push(at(shape.cx + shape.rx, shape.cy), at(shape.cx - shape.rx, shape.cy), at(shape.cx, shape.cy + shape.ry), at(shape.cx, shape.cy - shape.ry));
      return;
    case 'arc': {
      out.centers.push(at(shape.cx, shape.cy));
      const ry = shape.ry ?? shape.r;
      for (const deg of [shape.start, shape.end]) {
        const a = (deg * Math.PI) / 180;
        out.ends.push(at(shape.cx + shape.r * Math.cos(a), shape.cy - ry * Math.sin(a)));
      }
      return;
    }
    default:
      return;
  }
}

/** Interseção dos segmentos (inclusive nas pontas), se houver. */
export function crossing([a, b]: Segment, [c, d]: Segment): Point | undefined {
  const r = { x: b.x - a.x, y: b.y - a.y };
  const s = { x: d.x - c.x, y: d.y - c.y };
  const den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1e-9) return undefined;
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
  const u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / den;
  if (t < -1e-9 || t > 1 + 1e-9 || u < -1e-9 || u > 1 + 1e-9) return undefined;
  return { x: a.x + t * r.x, y: a.y + t * r.y };
}

/** Ponto do mouse com os encaixes ligados; `radius` em unidades da página. */
export function snapPoint(scene: Scene, p: Point, radius: number, grid: number, on: SnapSettings): SnapResult {
  let best: SnapResult | undefined;
  let dist = radius;
  const consider = (q: Point, kind: SnapKind) => {
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d <= dist) {
      dist = d;
      best = { at: q, kind };
    }
  };
  if (on.end || on.middle || on.center || on.intersection) {
    const f: Features = { ends: [], middles: [], centers: [], segments: [] };
    for (const item of scene.components.values()) {
      if (!item.graphic) continue;
      const b = item.bounds;
      if (p.x < b.x - radius || p.x > b.x + b.w + radius || p.y < b.y - radius || p.y > b.y + b.h + radius) continue;
      features(item.graphic, item.matrix, f);
    }
    if (on.end) for (const q of f.ends) consider(q, 'end');
    if (on.middle) for (const q of f.middles) consider(q, 'middle');
    if (on.center) for (const q of f.centers) consider(q, 'center');
    if (on.intersection)
      for (let i = 0; i < f.segments.length; i++)
        for (let j = i + 1; j < f.segments.length; j++) {
          const q = crossing(f.segments[i] as Segment, f.segments[j] as Segment);
          if (q) consider(q, 'intersection');
        }
  }
  if (on.connector) {
    const hit = connectorAt(scene, p, radius);
    if (hit) consider(hit.connector.at, 'connector');
  }
  if (best) return best;
  if (on.grid) return { at: { x: snap(p.x, grid), y: snap(p.y, grid) }, kind: 'grid' };
  return { at: p };
}
