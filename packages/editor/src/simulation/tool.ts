/**
 * Ferramenta da área de desenho durante a simulação (8.1, 8.5): nada se
 * edita; o cursor de mão marca os componentes acionáveis. O clique em si é
 * tratado pela simulação, que conhece o estado de cada acionamento.
 *
 * Instrumentos virtuais (9.2) continuam editáveis: um clique no mostrador
 * pede as propriedades, arrastá-lo o move, e as pontas se arrastam.
 */
import { distance, type Point, snap } from '../geometry.ts';
import { type InstrumentItem, instrumentAt, TIP_GRAB, tipAt } from '../instruments/instrument.ts';
import { TipTool } from '../tools/instrument.ts';
import { DRAG_PX, HIT_PX, type PointerInput, type Tool, type ToolHost } from '../tools/tool.ts';

interface Press {
  item: InstrumentItem;
  screen: Point;
  start: Point;
  moved: boolean;
}

export class SimulationTool implements Tool {
  readonly #host: ToolHost;
  readonly #actuatable: (screen: Point) => boolean;
  #press: Press | undefined;

  constructor(host: ToolHost, actuatable: (screen: Point) => boolean) {
    this.#host = host;
    this.#actuatable = actuatable;
  }

  down(e: PointerInput): void {
    if (e.button !== 0) return;
    const h = this.#host;
    const p = h.toPage(e.screen);
    const tol = HIT_PX / h.state.view.zoom;
    const tip = tipAt(h.state.scene, p, Math.max(tol, TIP_GRAB));
    if (tip) {
      h.setTool(new TipTool(h, tip.item.object, tip.which, e.screen));
      return;
    }
    const item = instrumentAt(h.state.scene, p, tol);
    if (item) this.#press = { item, screen: e.screen, start: p, moved: false };
  }

  move(e: PointerInput): void {
    const h = this.#host;
    const m = this.#press;
    if (!m) {
      const p = h.toPage(e.screen);
      const tol = HIT_PX / h.state.view.zoom;
      const instrument = tipAt(h.state.scene, p, Math.max(tol, TIP_GRAB)) ?? instrumentAt(h.state.scene, p, tol);
      h.setCursor(instrument || this.#actuatable(e.screen) ? 'pointer' : 'default');
      return;
    }
    if (!m.moved && distance(e.screen, m.screen) < DRAG_PX) return;
    m.moved = true;
    const d = this.#delta(m, h.toPage(e.screen));
    const o = m.item.object;
    h.setOverlay({ instrument: { ident: o.ident, object: { ...o, x1: o.x1 + d.dx, y1: o.y1 + d.dy } } });
    h.setCursor('move');
  }

  up(e: PointerInput): void {
    const h = this.#host;
    const m = this.#press;
    this.#press = undefined;
    if (!m) return;
    h.setOverlay({});
    h.setCursor('default');
    if (!m.moved) {
      h.request({ kind: 'instrument', ident: m.item.ident });
      return;
    }
    const d = this.#delta(m, h.toPage(e.screen));
    h.moveInstrument(m.item.ident, d.dx, d.dy);
  }

  cancel(): boolean {
    if (!this.#press) return false;
    this.#press = undefined;
    this.#host.setOverlay({});
    this.#host.setCursor('default');
    return true;
  }

  /** Deslocamento do mostrador com o canto na grade. */
  #delta(m: Press, p: Point): { dx: number; dy: number } {
    const g = this.#host.grid;
    const o = m.item.object;
    return { dx: snap(o.x1 + p.x - m.start.x, g) - o.x1, dy: snap(o.y1 + p.y - m.start.y, g) - o.y1 };
  }
}
