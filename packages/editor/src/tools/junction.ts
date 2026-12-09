/**
 * Definir conector (5.3): um clique põe uma derivação numa linha existente
 * ou um conector livre num ponto qualquer. Esc cancela.
 */
import { type Point, snap } from '../geometry.ts';
import { lineAt } from '../hit.ts';
import { snapOnSegment } from '../lines/polyline.ts';
import { HIT_PX, type PointerInput, type Tool, type ToolHost } from './tool.ts';

export class JunctionTool implements Tool {
  readonly #host: ToolHost;

  constructor(host: ToolHost) {
    this.#host = host;
    host.setCursor('crosshair');
  }

  down(e: PointerInput): void {
    if (e.button !== 0) return;
    const at = this.#point(e);
    this.cancel();
    this.#host.placeJunction(at);
  }

  move(e: PointerInput): void {
    this.#host.setOverlay({ target: { at: this.#point(e), ok: true } });
  }

  up(): void {}

  cancel(): boolean {
    const h = this.#host;
    h.setOverlay({});
    h.setCursor('default');
    h.done();
    return true;
  }

  #point(e: PointerInput): Point {
    const h = this.#host;
    const p = h.toPage(e.screen);
    const hit = lineAt(h.state.scene, p, HIT_PX / h.state.view.zoom);
    if (!hit) return { x: snap(p.x, h.grid), y: snap(p.y, h.grid) };
    return snapOnSegment(p, hit.item.points[hit.index] as Point, hit.item.points[hit.index + 1] as Point, h.grid);
  }
}
