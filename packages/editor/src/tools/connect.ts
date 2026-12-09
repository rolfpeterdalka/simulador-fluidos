/**
 * Ligar conectores (5.2): arrastar de um conector livre ou de uma derivação
 * até outro conector livre, uma derivação ou um ponto de linha (derivação em
 * T, 5.3). Soltar fora disso passa para cliques: cada clique fixa um
 * vértice, clicar num conector termina, dois cliques no mesmo ponto deixam
 * a ponta livre. Esc ou o botão direito cancelam.
 */
import type { ConnectorType } from '@sf/symbols';
import { distance, type Point, snap } from '../geometry.ts';
import { endAt, lineAt } from '../hit.ts';
import type { WireEnd } from '../lines/plan.ts';
import { directionOf, same, simplify, snapOnSegment } from '../lines/polyline.ts';
import { OPPOSITE, route, type RouteEnd } from '../lines/route.ts';
import { connectIdent } from '@sf/document';
import { acceptsLine, endpointName, type Scene } from '../scene.ts';
import { DRAG_PX, HIT_PX, type PointerInput, type Tool, type ToolHost } from './tool.ts';

export type WireTarget = WireEnd | { kind: 'blocked'; at: Point };

export const atOf = (w: WireTarget): Point => (w.kind === 'end' ? w.end.at : w.at);

export function typeOf(w: WireEnd): ConnectorType | undefined {
  return w.kind === 'end' ? w.end.type : w.kind === 'line' ? w.line.type : undefined;
}

/** Já existe ligação direta entre as duas pontas (o ident sairia repetido). */
function linked(scene: Scene, a: string, b: string): boolean {
  const [x, y] = [endpointName(a), endpointName(b)];
  return scene.byIdent.has(connectIdent(x, y)) || scene.byIdent.has(connectIdent(y, x));
}

/** O que há sob o ponto para receber a linha que sai de `from`. */
export function wireTarget(h: ToolHost, p: Point, from: WireEnd, free = true): WireTarget | undefined {
  const scene = h.state.scene;
  const tol = HIT_PX / h.state.view.zoom;
  const type = typeOf(from);
  const fits = (t?: ConnectorType) => !h.sameTypesOnly || !type || !t || t === type;
  const fromKey = from.kind === 'end' ? from.end.key : undefined;
  const end = endAt(scene, p, tol, (e) => e.key === fromKey);
  if (end) {
    const ok = acceptsLine(scene, end) && fits(end.type) && !(fromKey && linked(scene, fromKey, end.key));
    return ok ? { kind: 'end', end } : { kind: 'blocked', at: end.at };
  }
  const own = from.kind === 'line' ? from.line.ident : undefined;
  const hit = lineAt(scene, p, tol, (l) => l.ident === own || (fromKey !== undefined && l.ends.includes(fromKey)));
  if (hit) {
    const pts = hit.item.points;
    const at = snapOnSegment(p, pts[hit.index] as Point, pts[hit.index + 1] as Point, h.grid);
    if (!fits(hit.item.type) || same(at, pts[0] as Point) || same(at, pts[pts.length - 1] as Point)) return { kind: 'blocked', at };
    return { kind: 'line', line: hit.item, index: hit.index, at };
  }
  return free ? { kind: 'free', at: { x: snap(p.x, h.grid), y: snap(p.y, h.grid) } } : undefined;
}

/** Caminho do último vértice fixado até o alvo, desviando dos símbolos. */
export function wirePath(h: ToolHost, fixed: readonly Point[], from: WireEnd, target: WireTarget): Point[] {
  const last = fixed[fixed.length - 1] as Point;
  const n = fixed.length;
  const came = n > 1 ? directionOf(fixed[n - 2] as Point, last) : undefined;
  const start: RouteEnd = { at: last };
  if (came) start.avoid = OPPOSITE[came];
  else if (from.kind === 'end' && !from.end.junction && from.end.dir) start.dir = from.end.dir;
  const end: RouteEnd = { at: atOf(target) };
  if (target.kind === 'end' && !target.end.junction && target.end.dir) end.dir = target.end.dir;
  const items = h.state.scene.items;
  const obstacles = items.filter((i) => (i.kind === 'component' && !i.graphic) || i.kind === 'group').map((i) => i.bounds);
  const lines = items.flatMap((i) => (i.kind === 'line' ? [i.points] : []));
  const path = route(start, end, obstacles, h.grid, [...lines, fixed]);
  return simplify([...fixed, ...path.slice(1)]);
}

export class ConnectTool implements Tool {
  readonly #host: ToolHost;
  readonly #from: WireEnd;
  readonly #press: Point;
  readonly #onClick: () => void;
  #phase: 'press' | 'drag' | 'click' = 'press';
  #fixed: Point[];
  #last: Point;

  /** `onClick`: o que fazer se o botão soltar sem arrastar (selecionar o dono do conector). */
  constructor(host: ToolHost, from: WireEnd, screen: Point, onClick: () => void) {
    this.#host = host;
    this.#from = from;
    this.#press = screen;
    this.#onClick = onClick;
    this.#last = from.kind === 'end' ? from.end.at : from.at;
    this.#fixed = [this.#last];
  }

  down(e: PointerInput): void {
    if (this.#phase !== 'click' || e.button !== 0) return;
    const t = this.#target(e.screen);
    if (t.kind === 'blocked') return;
    if (t.kind !== 'free') {
      this.#finish(t);
      return;
    }
    if (same(t.at, this.#last)) {
      if (!same(t.at, this.#fixed[0] as Point)) this.#finish(t);
      return;
    }
    this.#fixed = wirePath(this.#host, this.#fixed, this.#from, t);
    this.#last = t.at;
  }

  move(e: PointerInput): void {
    if (this.#phase === 'press') {
      if (distance(e.screen, this.#press) < DRAG_PX) return;
      this.#phase = 'drag';
    }
    const t = this.#target(e.screen);
    const h = this.#host;
    h.setOverlay({ wire: wirePath(h, this.#fixed, this.#from, t), ...(t.kind === 'free' ? {} : { target: { at: atOf(t), ok: t.kind !== 'blocked' } }) });
    h.setCursor(t.kind === 'blocked' ? 'not-allowed' : 'crosshair');
  }

  up(e: PointerInput): void {
    if (this.#phase === 'press') {
      this.#end();
      this.#onClick();
      return;
    }
    if (this.#phase !== 'drag') return;
    const t = this.#target(e.screen);
    if (t.kind === 'end' || t.kind === 'line') this.#finish(t);
    else this.#phase = 'click';
  }

  cancel(): boolean {
    this.#end();
    return true;
  }

  #target(screen: Point): WireTarget {
    return wireTarget(this.#host, this.#host.toPage(screen), this.#from) as WireTarget;
  }

  #finish(t: WireEnd): void {
    const path = wirePath(this.#host, this.#fixed, this.#from, t);
    this.#end();
    this.#host.addWire(this.#from, t, path);
  }

  #end(): void {
    const h = this.#host;
    h.setOverlay({});
    h.setCursor('default');
    h.done();
  }
}
