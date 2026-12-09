/**
 * Ferramenta de cliques (6.4, 6.6): cada clique entrega um ponto da página,
 * na grade, ou sobre a linha sob o mouse quando há uma. Em série (bornes,
 * interrupções em sequência) continua até Esc; senão termina no primeiro
 * clique aceito.
 */
import { type Point, snap } from '../geometry.ts';
import { lineAt } from '../hit.ts';
import { snapOnSegment } from '../lines/polyline.ts';
import { HIT_PX, type PointerInput, type Tool, type ToolHost } from './tool.ts';

export interface ClickOptions {
  /** Continua depois de cada clique, até Esc. */
  sticky?: boolean;
  /** Só aceita pontos sobre linhas (o alvo fica vermelho fora delas). */
  onLine?: boolean;
}

export class ClickTool implements Tool {
  readonly #host: ToolHost;
  readonly #click: (at: Point, e: PointerInput) => boolean;
  readonly #opts: ClickOptions;

  /** `click` devolve se o clique foi aceito. */
  constructor(host: ToolHost, click: (at: Point, e: PointerInput) => boolean, opts: ClickOptions = {}) {
    this.#host = host;
    this.#click = click;
    this.#opts = opts;
    host.setCursor('crosshair');
  }

  down(e: PointerInput): void {
    if (e.button !== 0) return;
    const { at } = this.#point(e);
    if (this.#click(at, e) && !this.#opts.sticky && !e.shift) this.cancel();
  }

  move(e: PointerInput): void {
    const { at, line } = this.#point(e);
    this.#host.setOverlay({ target: { at, ok: !this.#opts.onLine || line } });
  }

  up(): void {}

  cancel(): boolean {
    const h = this.#host;
    h.setOverlay({});
    h.setCursor('default');
    h.done();
    return true;
  }

  #point(e: PointerInput): { at: Point; line: boolean } {
    const h = this.#host;
    const p = h.toPage(e.screen);
    const hit = lineAt(h.state.scene, p, HIT_PX / h.state.view.zoom);
    if (!hit) return { at: { x: snap(p.x, h.grid), y: snap(p.y, h.grid) }, line: false };
    return { at: snapOnSegment(p, hit.item.points[hit.index] as Point, hit.item.points[hit.index + 1] as Point, h.grid), line: true };
  }
}
