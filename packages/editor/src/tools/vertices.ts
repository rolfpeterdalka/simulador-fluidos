/**
 * Edição de polilinha (5.11): alças nos vértices. Arrastar uma alça move o
 * vértice; clicar num segmento insere um vértice ali; Ctrl+clique numa alça
 * remove o vértice (ficam pelo menos dois). Numa linha, só as duas pontas
 * andam. Esc ou um clique fora do elemento saem do modo.
 */
import type { Shape } from '@sf/symbols';
import { apply, distance, type Point } from '../geometry.ts';
import { pairs, segmentDistance } from '../graphics/graphic.ts';
import { drawPoint } from './draw.ts';
import { HIT_PX, type PointerInput, type Tool, type ToolHost } from './tool.ts';

/** Elemento com os vértices dados (unidades da página), mantendo o traço. */
export function withVertices(s: Shape, points: readonly Point[]): Shape | undefined {
  if (s.kind === 'line' && points.length === 2) {
    const [a, b] = points as [Point, Point];
    return { ...s, x1: a.x, y1: a.y, x2: b.x, y2: b.y };
  }
  if (s.kind === 'polyline' && points.length >= 2) return { ...s, points: points.flatMap((p) => [p.x, p.y]) };
  return undefined;
}

export class VertexTool implements Tool {
  readonly #host: ToolHost;
  readonly #ident: string;
  #drag?: { index: number; moved: boolean; points: Point[] };

  constructor(host: ToolHost, ident: string) {
    this.#host = host;
    this.#ident = ident;
    host.setCursor('default');
    this.#show();
  }

  down(e: PointerInput): void {
    if (e.button !== 0) return;
    const h = this.#host;
    const shape = this.#shape();
    const pts = this.#vertices();
    if (!shape || !pts) return this.#leave();
    const p = h.toPage(e.screen);
    const tol = (1.5 * HIT_PX) / h.state.view.zoom;
    const i = pts.findIndex((v) => distance(v, p) <= tol);
    if (i >= 0 && e.ctrl) {
      if (shape.kind === 'polyline' && pts.length > 2) h.setGraphicPoints(this.#ident, pts.filter((_, j) => j !== i), 'Remover vértice');
      this.#show();
      return;
    }
    if (i >= 0) {
      this.#drag = { index: i, moved: false, points: pts };
      return;
    }
    if (shape.kind === 'polyline') {
      const ring = shape.closed ? [...pts, pts[0] as Point] : pts;
      for (let j = 0; j + 1 < ring.length; j++) {
        if (segmentDistance(p, ring[j] as Point, ring[j + 1] as Point) > tol) continue;
        const next = [...pts.slice(0, j + 1), drawPoint(h, e), ...pts.slice(j + 1)];
        h.setGraphicPoints(this.#ident, next, 'Inserir vértice');
        this.#drag = { index: j + 1, moved: false, points: next };
        this.#show();
        return;
      }
    }
    this.#leave();
  }

  move(e: PointerInput): void {
    const d = this.#drag;
    const shape = this.#shape();
    if (!d || !shape) return;
    const at = drawPoint(this.#host, e);
    d.points = d.points.map((v, j) => (j === d.index ? at : v));
    d.moved = true;
    const preview = withVertices(shape, d.points);
    this.#host.setOverlay({ handles: d.points, ...(preview ? { shape: preview } : {}) });
  }

  up(): void {
    const d = this.#drag;
    this.#drag = undefined;
    if (d?.moved) this.#host.setGraphicPoints(this.#ident, d.points, 'Mover vértice');
    this.#show();
  }

  cancel(): boolean {
    if (this.#drag) {
      this.#drag = undefined;
      this.#show();
      return true;
    }
    this.#leave();
    return true;
  }

  #item() {
    return this.#host.state.scene.components.get(this.#ident);
  }

  /** Elemento em edição, em unidades da página. */
  #shape(): Shape | undefined {
    const item = this.#item();
    const pts = this.#vertices();
    return item?.graphic && pts ? withVertices(item.graphic, pts) : undefined;
  }

  #vertices(): Point[] | undefined {
    const item = this.#item();
    const s = item?.graphic;
    if (!item || !s) return undefined;
    const local =
      s.kind === 'line'
        ? [
            { x: s.x1, y: s.y1 },
            { x: s.x2, y: s.y2 },
          ]
        : s.kind === 'polyline'
          ? pairs(s.points)
          : undefined;
    return local?.map((p) => apply(item.matrix, p));
  }

  #show(): void {
    const pts = this.#vertices();
    this.#host.setOverlay(pts ? { handles: pts } : {});
  }

  #leave(): void {
    const h = this.#host;
    h.setOverlay({});
    h.setCursor('default');
    h.done();
  }
}
