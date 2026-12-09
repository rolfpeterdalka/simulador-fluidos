/** Ferramentas da vista: deslocar com o botão do meio e zoom por área (4.7). */
import { type Point, rectFrom } from '../geometry.ts';
import { fit, pan, type View } from '../viewport.ts';
import type { PointerInput, Tool, ToolHost } from './tool.ts';

/** Arrastar com o botão do meio desloca a vista; soltar volta à ferramenta anterior. */
export class PanTool implements Tool {
  readonly #host: ToolHost;
  readonly #resume: () => void;
  #last?: Point;

  /** `resume` devolve a ferramenta que estava ativa (uma ligação em curso continua). */
  constructor(host: ToolHost, resume: () => void = () => host.done()) {
    this.#host = host;
    this.#resume = resume;
  }

  down(e: PointerInput): void {
    this.#last = e.screen;
    this.#host.setCursor('grabbing');
  }

  move(e: PointerInput): void {
    if (!this.#last) return;
    const view: View = this.#host.state.view;
    this.#host.setView(pan(view, e.screen.x - this.#last.x, e.screen.y - this.#last.y));
    this.#last = e.screen;
  }

  up(): void {
    this.#last = undefined;
    this.#host.setCursor('default');
    this.#resume();
  }

  cancel(): boolean {
    this.up();
    return true;
  }
}

/** Retângulo menor que isto, em pixels, não muda a vista. */
const MIN_AREA_PX = 4;

/** Zoom por área: arrastar um retângulo; a vista passa a mostrá-lo inteiro. */
export class ZoomAreaTool implements Tool {
  readonly #host: ToolHost;
  #start?: { page: Point; screen: Point };

  constructor(host: ToolHost) {
    this.#host = host;
    host.setCursor('zoom-in');
  }

  down(e: PointerInput): void {
    if (e.button !== 0) return;
    this.#start = { page: this.#host.toPage(e.screen), screen: e.screen };
  }

  move(e: PointerInput): void {
    if (this.#start) this.#host.setOverlay({ rubber: rectFrom(this.#start.page, this.#host.toPage(e.screen)) });
  }

  up(e: PointerInput): void {
    const start = this.#start;
    if (!start) return;
    const h = this.#host;
    h.setOverlay({});
    const big = Math.abs(e.screen.x - start.screen.x) >= MIN_AREA_PX && Math.abs(e.screen.y - start.screen.y) >= MIN_AREA_PX;
    if (big) h.setView(fit(rectFrom(start.page, h.toPage(e.screen)), h.state.size, 0), true);
    this.#finish();
  }

  cancel(): boolean {
    this.#host.setOverlay({});
    this.#finish();
    return true;
  }

  #finish(): void {
    this.#start = undefined;
    this.#host.setCursor('default');
    this.#host.done();
  }
}
