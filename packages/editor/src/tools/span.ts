/**
 * Ferramenta de dois pontos das linhas de condução e de potencial (6.5,
 * 6.6): dois cliques, ou clique e arrasto, definem as pontas; a linha fica
 * só horizontal ou vertical (o eixo maior manda) e as paralelas aparecem
 * na prévia. Em sequência, continua até Esc. Livre (cabos, 6.6): o traço
 * vai em qualquer direção.
 */
import { type Point, snap } from '../geometry.ts';
import { type PointerInput, type Tool, type ToolHost } from './tool.ts';

export interface SpanOptions {
  /** Linhas paralelas e a distância entre elas, em unidades. */
  count?: number;
  spacing?: number;
  /** Desenhar várias em sequência, até Esc. */
  sticky?: boolean;
  /** Traço livre, em qualquer direção (cabos): sem prender ao eixo nem paralelas. */
  free?: boolean;
}

/** Ponta final presa ao eixo maior: horizontal ou vertical a partir de `a`. */
export const orthoEnd = (a: Point, b: Point): Point => (Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? { x: b.x, y: a.y } : { x: a.x, y: b.y });

/** Pontas das `count` paralelas: abaixo da horizontal, à direita da vertical. */
export function parallels(a: Point, b: Point, count: number, spacing: number): [Point, Point][] {
  const horizontal = a.y === b.y;
  return Array.from({ length: Math.max(1, count) }, (_, i) => {
    const d = i * spacing;
    return horizontal
      ? [
          { x: a.x, y: a.y + d },
          { x: b.x, y: b.y + d },
        ]
      : [
          { x: a.x + d, y: a.y },
          { x: b.x + d, y: b.y },
        ];
  });
}

/** Arrasto menor que isto (pixels) conta como clique. */
const DRAG_PX = 4;

export class SpanTool implements Tool {
  readonly #host: ToolHost;
  readonly #done: (a: Point, b: Point) => void;
  readonly #opts: SpanOptions;
  #start?: Point;
  #pressScreen?: Point;

  constructor(host: ToolHost, done: (a: Point, b: Point) => void, opts: SpanOptions = {}) {
    this.#host = host;
    this.#done = done;
    this.#opts = opts;
    host.setCursor('crosshair');
  }

  down(e: PointerInput): void {
    if (e.button !== 0) return;
    const at = this.#point(e);
    if (!this.#start) {
      this.#start = at;
      this.#pressScreen = e.screen;
      return;
    }
    this.#finish(at, e);
  }

  move(e: PointerInput): void {
    const at = this.#point(e);
    const h = this.#host;
    if (!this.#start) {
      h.setOverlay({ target: { at, ok: true } });
      return;
    }
    const end = this.#opts.free ? at : orthoEnd(this.#start, at);
    const lines = new Map<string, readonly Point[]>(parallels(this.#start, end, this.#opts.count ?? 1, this.#opts.spacing ?? 0).map((p, i) => [`span-${i}`, p]));
    h.setOverlay({ target: { at: end, ok: true }, lines });
  }

  up(e: PointerInput): void {
    const press = this.#pressScreen;
    this.#pressScreen = undefined;
    if (!this.#start || !press) return;
    // Clique e arrasto: soltar define a outra ponta.
    if (Math.hypot(e.screen.x - press.x, e.screen.y - press.y) > DRAG_PX) this.#finish(this.#point(e), e);
  }

  cancel(): boolean {
    const h = this.#host;
    h.setOverlay({});
    h.setCursor('default');
    h.done();
    return true;
  }

  #finish(at: Point, e: PointerInput): void {
    const a = this.#start as Point;
    const b = this.#opts.free ? at : orthoEnd(a, at);
    this.#start = undefined;
    this.#host.setOverlay({});
    if (a.x !== b.x || a.y !== b.y) this.#done(a, b);
    if (!this.#opts.sticky && !e.shift) this.cancel();
  }

  #point(e: PointerInput): Point {
    const h = this.#host;
    const p = h.toPage(e.screen);
    return { x: snap(p.x, h.grid), y: snap(p.y, h.grid) };
  }
}
