/**
 * Arrastar um segmento de linha (5.5): na perpendicular, com os vizinhos se
 * ajustando; os alinhados através de derivações vão junto, salvo se a linha
 * já estava selecionada. Soltar o segmento sobre um conector livre ou sobre
 * outra linha cria a derivação em T e a linha nova (5.3).
 */
import { distance, type Point, snap } from '../geometry.ts';
import type { LineHit } from '../hit.ts';
import { type LinePlan, previewOf, type WireEnd } from '../lines/plan.ts';
import { axisOf, snapOnSegment } from '../lines/polyline.ts';
import { atOf, wirePath, wireTarget } from './connect.ts';
import { DRAG_PX, type PointerInput, type Tool, type ToolHost } from './tool.ts';

export class SegmentTool implements Tool {
  readonly #host: ToolHost;
  readonly #hit: LineHit;
  readonly #press: Point;
  readonly #chain: boolean;
  readonly #onClick: () => void;
  readonly #grab: WireEnd;
  #dragging = false;

  constructor(host: ToolHost, hit: LineHit, screen: Point, chain: boolean, onClick: () => void) {
    this.#host = host;
    this.#hit = hit;
    this.#press = screen;
    this.#chain = chain;
    this.#onClick = onClick;
    const pts = hit.item.points;
    this.#grab = { kind: 'line', line: hit.item, index: hit.index, at: snapOnSegment(hit.at, pts[hit.index] as Point, pts[hit.index + 1] as Point, host.grid) };
  }

  down(): void {}

  move(e: PointerInput): void {
    if (!this.#dragging) {
      if (distance(e.screen, this.#press) < DRAG_PX) return;
      this.#dragging = true;
    }
    const h = this.#host;
    const t = this.#target(e);
    if (t) {
      h.setOverlay({ wire: wirePath(h, [atOf(this.#grab)], this.#grab, t), target: { at: atOf(t), ok: t.kind !== 'blocked' } });
      h.setCursor(t.kind === 'blocked' ? 'not-allowed' : 'crosshair');
      return;
    }
    h.setOverlay(previewOf(h.state.scene, this.#plan(e)));
    h.setCursor('move');
  }

  up(e: PointerInput): void {
    const h = this.#host;
    h.setOverlay({});
    h.setCursor('default');
    h.done();
    if (!this.#dragging) {
      this.#onClick();
      return;
    }
    const t = this.#target(e);
    if (t?.kind === 'blocked') return;
    if (t) h.addWire(this.#grab, t, wirePath(h, [atOf(this.#grab)], this.#grab, t));
    else h.commit('Mover linha', this.#plan(e));
  }

  cancel(): boolean {
    const h = this.#host;
    h.setOverlay({});
    h.setCursor('default');
    h.done();
    return true;
  }

  /** Conector livre ou outra linha sob o mouse (derivação em T). */
  #target(e: PointerInput) {
    const t = wireTarget(this.#host, this.#host.toPage(e.screen), this.#grab, false);
    return t?.kind === 'free' ? undefined : t;
  }

  #plan(e: PointerInput): LinePlan {
    const h = this.#host;
    const { item, index } = this.#hit;
    const a = item.points[index] as Point;
    const axis = axisOf(a, item.points[index + 1] as Point);
    const p = h.toPage(e.screen);
    const v = axis === 'h' ? p.y : p.x;
    const c = axis === 'h' ? a.y : a.x;
    const d = (e.ctrl ? v : snap(v, h.grid)) - c;
    return h.segmentPlan(item, index, d, this.#chain);
  }
}
